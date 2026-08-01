import { createHash, randomBytes, randomUUID } from "node:crypto"

import {
  DesignerDocumentCodecSchema,
  DesignerDocumentErrorCode,
  DesignerDocumentVersionSourceSchema,
  type CreateDesignerSaveIntentRequest,
  type DesignerDocumentDetail,
  type DesignerDocumentLeaseCredential,
  type DesignerDocumentSummary,
  type DesignerDocumentViewState,
} from "@workspace/agent-contracts"
import { and, desc, eq, isNotNull, isNull, lt, or } from "drizzle-orm"
import type { TransactionSql } from "postgres"

import { designerDocument, designerDocumentVersion } from "@/db/auth-schema"
import { db, dbClient } from "@/db/client"
import {
  copyR2Object,
  createR2DownloadIntent,
  createR2UploadIntent,
  getDocumentCodecContentType,
  getDocumentVersionObjectKey,
  headR2Object,
  nativeDocumentWritesEnabled,
} from "@/storage/r2"
import { revokeUserEditorConnection } from "@/agent/server/partykit-bridge"

import {
  mapDocumentRow,
  mapVersionRow,
  serializePostgresTimestamp,
  type RawDocumentRow,
  type RawVersionRow,
} from "./row-mapping"

const LEASE_DURATION_MS = 45_000
const PENDING_UPLOAD_MAX_AGE_MS = 24 * 60 * 60 * 1000

type DocumentRow = typeof designerDocument.$inferSelect

type LeaseRow = {
  client_id: string
  expires_at: Date | string
  token_hash: string
}

export class DocumentServiceError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string
  ) {
    super(message)
  }
}

function notFound() {
  return new DocumentServiceError(
    DesignerDocumentErrorCode.NotFound,
    404,
    "Document not found."
  )
}

function leaseLost() {
  return new DocumentServiceError(
    DesignerDocumentErrorCode.LeaseLost,
    409,
    "The document editing lease is no longer active."
  )
}

function revisionConflict() {
  return new DocumentServiceError(
    DesignerDocumentErrorCode.RevisionConflict,
    409,
    "The document changed in another editor."
  )
}

function iso(value: Date) {
  return value.toISOString()
}

function toSummary(row: DocumentRow): DesignerDocumentSummary {
  return {
    createdAt: iso(row.createdAt),
    deletedAt: row.deletedAt ? iso(row.deletedAt) : null,
    id: row.id as DesignerDocumentSummary["id"],
    revision: row.revision,
    roomId: row.roomId,
    title: row.title,
    updatedAt: iso(row.updatedAt),
  }
}

function toDetail(row: DocumentRow): DesignerDocumentDetail {
  return {
    ...toSummary(row),
    currentVersionId:
      (row.currentVersionId as DesignerDocumentDetail["currentVersionId"]) ??
      null,
    viewState: row.viewState,
  }
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

function createLeaseToken() {
  return randomBytes(32).toString("base64url")
}

function timestampMs(value: Date | string) {
  const milliseconds =
    value instanceof Date ? value.getTime() : new Date(value).getTime()
  if (Number.isNaN(milliseconds)) {
    throw new Error("Lease expiry is not a valid timestamp.")
  }
  return milliseconds
}

function logDocumentEvent(input: {
  documentId: string
  event: string
  ownerId: string
  resultClass: string
}) {
  console.info(
    JSON.stringify({
      documentHash: createHash("sha256")
        .update(input.documentId)
        .digest("hex")
        .slice(0, 16),
      event: input.event,
      ownerHash: createHash("sha256")
        .update(input.ownerId)
        .digest("hex")
        .slice(0, 16),
      resultClass: input.resultClass,
    })
  )
}

function encodeCursor(row: DocumentRow) {
  return Buffer.from(
    JSON.stringify({ id: row.id, updatedAt: row.updatedAt.toISOString() })
  ).toString("base64url")
}

function parseCursor(value: string | null) {
  if (!value) return null
  try {
    const parsed = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8")
    ) as { id?: unknown; updatedAt?: unknown }
    if (typeof parsed.id !== "string" || typeof parsed.updatedAt !== "string") {
      return null
    }
    const updatedAt = new Date(parsed.updatedAt)
    return Number.isNaN(updatedAt.getTime())
      ? null
      : { id: parsed.id, updatedAt }
  } catch {
    return null
  }
}

async function ownedDocument(ownerId: string, documentId: string) {
  const [row] = await db
    .select()
    .from(designerDocument)
    .where(
      and(
        eq(designerDocument.id, documentId),
        eq(designerDocument.ownerId, ownerId),
        isNull(designerDocument.deletedAt)
      )
    )
    .limit(1)
  if (!row) throw notFound()
  return row
}

async function assertLease(
  sql: TransactionSql<Record<string, never>>,
  documentId: string,
  credential: DesignerDocumentLeaseCredential
) {
  const [lease] = await sql<LeaseRow[]>`
    select client_id, token_hash, expires_at
    from designer_document_edit_lease
    where document_id = ${documentId}::uuid
    for update
  `
  if (
    !lease ||
    lease.client_id !== credential.clientId ||
    lease.token_hash !== tokenHash(credential.leaseToken) ||
    timestampMs(lease.expires_at) <= Date.now()
  ) {
    throw leaseLost()
  }
}

export async function listDocuments(
  ownerId: string,
  options: { cursor?: string | null; deleted?: boolean } = {}
) {
  const cursor = parseCursor(options.cursor ?? null)
  const deletedFilter = options.deleted
    ? isNotNull(designerDocument.deletedAt)
    : isNull(designerDocument.deletedAt)
  const cursorFilter = cursor
    ? or(
        lt(designerDocument.updatedAt, cursor.updatedAt),
        and(
          eq(designerDocument.updatedAt, cursor.updatedAt),
          lt(designerDocument.id, cursor.id)
        )
      )
    : undefined

  const rows = await db
    .select()
    .from(designerDocument)
    .where(
      and(eq(designerDocument.ownerId, ownerId), deletedFilter, cursorFilter)
    )
    .orderBy(desc(designerDocument.updatedAt), desc(designerDocument.id))
    .limit(51)
  const page = rows.slice(0, 50)
  return {
    documents: page.map(toSummary),
    nextCursor:
      rows.length > page.length && page.length
        ? encodeCursor(page[page.length - 1]!)
        : null,
  }
}

export async function createDocument(input: {
  legacyFingerprint?: string
  legacyRoomId?: string
  ownerId: string
  title?: string
}) {
  return dbClient.begin(async (sql) => {
    if (input.legacyFingerprint) {
      const [existing] = await sql<{ document_id: string }[]>`
        select document_id
        from designer_document_import
        where owner_id = ${input.ownerId}
          and fingerprint = ${input.legacyFingerprint}
      `
      if (existing) {
        const [rawDocument] = await sql<RawDocumentRow[]>`
          select * from designer_document
          where id = ${existing.document_id}::uuid
            and owner_id = ${input.ownerId}
        `
        if (rawDocument) {
          const document = mapDocumentRow(rawDocument)
          logDocumentEvent({
            documentId: document.id,
            event: "document.legacy_import",
            ownerId: input.ownerId,
            resultClass: "idempotent",
          })
          return toDetail(document)
        }
      }
    }

    const id = randomUUID()
    const roomId = input.legacyRoomId ?? randomUUID()
    const [rawDocument] = await sql<RawDocumentRow[]>`
      insert into designer_document (id, owner_id, title, room_id)
      values (
        ${id}::uuid,
        ${input.ownerId},
        ${input.title ?? "Untitled"},
        ${roomId}::uuid
      )
      returning *
    `
    if (!rawDocument) throw new Error("Document creation returned no row.")
    const document = mapDocumentRow(rawDocument)

    if (input.legacyFingerprint) {
      const [mapping] = await sql<{ document_id: string }[]>`
        insert into designer_document_import (
          owner_id, fingerprint, document_id
        )
        values (
          ${input.ownerId},
          ${input.legacyFingerprint},
          ${id}::uuid
        )
        on conflict (owner_id, fingerprint) do nothing
        returning document_id
      `
      if (!mapping) {
        await sql`
          delete from designer_document where id = ${id}::uuid
        `
        const [existingMapping] = await sql<{ document_id: string }[]>`
          select document_id
          from designer_document_import
          where owner_id = ${input.ownerId}
            and fingerprint = ${input.legacyFingerprint}
        `
        if (!existingMapping) {
          throw new Error("Legacy import mapping could not be resolved.")
        }
        const [rawExistingDocument] = await sql<RawDocumentRow[]>`
          select * from designer_document
          where id = ${existingMapping.document_id}::uuid
            and owner_id = ${input.ownerId}
        `
        if (!rawExistingDocument) {
          throw new Error("Legacy import document could not be resolved.")
        }
        return toDetail(mapDocumentRow(rawExistingDocument))
      }
    }
    logDocumentEvent({
      documentId: document.id,
      event: input.legacyFingerprint
        ? "document.legacy_import"
        : "document.created",
      ownerId: input.ownerId,
      resultClass: "created",
    })
    return toDetail(document)
  })
}

export async function getDocument(ownerId: string, documentId: string) {
  return toDetail(await ownedDocument(ownerId, documentId))
}

export async function updateDocument(
  ownerId: string,
  documentId: string,
  input: { title?: string; viewState?: DesignerDocumentViewState }
) {
  const [row] = await db
    .update(designerDocument)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.viewState !== undefined ? { viewState: input.viewState } : {}),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(designerDocument.id, documentId),
        eq(designerDocument.ownerId, ownerId),
        isNull(designerDocument.deletedAt)
      )
    )
    .returning()
  if (!row) throw notFound()
  return toDetail(row)
}

export async function softDeleteDocument(ownerId: string, documentId: string) {
  const [row] = await db
    .update(designerDocument)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(designerDocument.id, documentId),
        eq(designerDocument.ownerId, ownerId),
        isNull(designerDocument.deletedAt)
      )
    )
    .returning()
  if (!row) throw notFound()
}

export async function restoreDeletedDocument(
  ownerId: string,
  documentId: string
) {
  const [row] = await db
    .update(designerDocument)
    .set({ deletedAt: null, updatedAt: new Date() })
    .where(
      and(
        eq(designerDocument.id, documentId),
        eq(designerDocument.ownerId, ownerId),
        isNotNull(designerDocument.deletedAt)
      )
    )
    .returning()
  if (!row) throw notFound()
  return toDetail(row)
}

export async function acquireDocumentLease(input: {
  action: "acquire" | "takeover"
  clientId: string
  documentId: string
  ownerId: string
}) {
  await ownedDocument(input.ownerId, input.documentId)
  const result = await dbClient.begin(async (sql) => {
    await sql`
      select id
      from designer_document
      where id = ${input.documentId}::uuid
        and owner_id = ${input.ownerId}
        and deleted_at is null
      for update
    `
    const [existing] = await sql<LeaseRow[]>`
      select client_id, token_hash, expires_at
      from designer_document_edit_lease
      where document_id = ${input.documentId}::uuid
      for update
    `
    if (
      existing &&
      timestampMs(existing.expires_at) > Date.now() &&
      existing.client_id !== input.clientId &&
      input.action !== "takeover"
    ) {
      logDocumentEvent({
        documentId: input.documentId,
        event: "document.lease",
        ownerId: input.ownerId,
        resultClass: "conflict",
      })
      throw new DocumentServiceError(
        DesignerDocumentErrorCode.LeaseConflict,
        409,
        "This document is being edited in another tab or device."
      )
    }

    const token = createLeaseToken()
    const expiresAt = new Date(Date.now() + LEASE_DURATION_MS)
    const expiresAtIso = serializePostgresTimestamp(
      expiresAt,
      "designer_document_edit_lease.expires_at"
    )
    await sql`
      insert into designer_document_edit_lease (
        document_id, client_id, token_hash, acquired_at, heartbeat_at,
        expires_at
      )
      values (
        ${input.documentId}::uuid,
        ${input.clientId}::uuid,
        ${tokenHash(token)},
        now(),
        now(),
        ${expiresAtIso}::timestamptz
      )
      on conflict (document_id) do update set
        client_id = excluded.client_id,
        token_hash = excluded.token_hash,
        acquired_at = excluded.acquired_at,
        heartbeat_at = excluded.heartbeat_at,
        expires_at = excluded.expires_at
    `
    logDocumentEvent({
      documentId: input.documentId,
      event: "document.lease",
      ownerId: input.ownerId,
      resultClass: input.action === "takeover" ? "takeover" : "acquired",
    })
    return {
      clientId: input.clientId,
      expiresAt: expiresAtIso,
      leaseToken: token,
      replacedClientId:
        existing?.client_id && existing.client_id !== input.clientId
          ? existing.client_id
          : null,
    }
  })
  if (result.replacedClientId) {
    await revokeUserEditorConnection({
      clientId: result.replacedClientId,
      documentId: input.documentId,
      ownerId: input.ownerId,
    }).catch(() => false)
  }
  return {
    clientId: result.clientId,
    expiresAt: result.expiresAt,
    leaseToken: result.leaseToken,
  }
}

export async function heartbeatDocumentLease(input: {
  credential: DesignerDocumentLeaseCredential
  documentId: string
  ownerId: string
}) {
  await ownedDocument(input.ownerId, input.documentId)
  return dbClient.begin(async (sql) => {
    await assertLease(sql, input.documentId, input.credential)
    const expiresAt = new Date(Date.now() + LEASE_DURATION_MS)
    const expiresAtIso = serializePostgresTimestamp(
      expiresAt,
      "designer_document_edit_lease.expires_at"
    )
    await sql`
      update designer_document_edit_lease
      set heartbeat_at = now(), expires_at = ${expiresAtIso}::timestamptz
      where document_id = ${input.documentId}::uuid
    `
    return {
      clientId: input.credential.clientId,
      expiresAt: expiresAtIso,
      leaseToken: input.credential.leaseToken,
    }
  })
}

export async function releaseDocumentLease(input: {
  credential: DesignerDocumentLeaseCredential
  documentId: string
  ownerId: string
}) {
  await ownedDocument(input.ownerId, input.documentId)
  const deleted = await dbClient`
    delete from designer_document_edit_lease
    where document_id = ${input.documentId}::uuid
      and client_id = ${input.credential.clientId}::uuid
      and token_hash = ${tokenHash(input.credential.leaseToken)}
  `
  if (deleted.count > 0) {
    await revokeUserEditorConnection({
      clientId: input.credential.clientId,
      documentId: input.documentId,
      ownerId: input.ownerId,
    }).catch(() => false)
  }
}

export async function createSaveIntent(input: {
  documentId: string
  ownerId: string
  request: CreateDesignerSaveIntentRequest
}) {
  const result = await dbClient.begin(async (sql) => {
    const [rawDocument] = await sql<RawDocumentRow[]>`
      select *
      from designer_document
      where id = ${input.documentId}::uuid
        and owner_id = ${input.ownerId}
        and deleted_at is null
      for update
    `
    if (!rawDocument) throw notFound()
    const document = mapDocumentRow(rawDocument)
    await assertLease(sql, input.documentId, input.request)

    const [rawExisting] = await sql<RawVersionRow[]>`
      select *
      from designer_document_version
      where document_id = ${input.documentId}::uuid
        and client_save_id = ${input.request.clientSaveId}::uuid
    `
    if (rawExisting) {
      const existing = mapVersionRow(rawExisting)
      if (
        existing.baseRevision !== input.request.baseRevision ||
        existing.byteLength !== input.request.byteLength ||
        existing.codec !== input.request.codec ||
        existing.sha256 !== input.request.sha256 ||
        existing.source !== input.request.source
      ) {
        throw new DocumentServiceError(
          DesignerDocumentErrorCode.InvalidRequest,
          409,
          "The save identifier was already used for different content."
        )
      }
      logDocumentEvent({
        documentId: input.documentId,
        event: "document.save_intent",
        ownerId: input.ownerId,
        resultClass: "idempotent",
      })
      return existing
    }

    if (
      input.request.codec === "open-pencil-native-v1" &&
      !nativeDocumentWritesEnabled(
        process.env,
        `${input.ownerId}:${input.documentId}`
      )
    ) {
      throw new DocumentServiceError(
        DesignerDocumentErrorCode.StorageUnavailable,
        503,
        "Native document writes are temporarily paused. The local recovery checkpoint is unchanged."
      )
    }

    if (document.revision !== input.request.baseRevision) {
      throw revisionConflict()
    }

    const versionId = randomUUID()
    const r2Key = getDocumentVersionObjectKey(
      input.ownerId,
      input.documentId,
      versionId,
      input.request.codec
    )
    const [rawCreated] = await sql<RawVersionRow[]>`
      insert into designer_document_version (
        id, document_id, client_save_id, base_revision, status, r2_key,
        byte_length, sha256, codec, source
      )
      values (
        ${versionId}::uuid,
        ${input.documentId}::uuid,
        ${input.request.clientSaveId}::uuid,
        ${input.request.baseRevision},
        'pending',
        ${r2Key},
        ${input.request.byteLength},
        ${input.request.sha256},
        ${input.request.codec},
        ${input.request.source}
      )
      returning *
    `
    if (!rawCreated) throw new Error("Save intent creation returned no row.")
    const created = mapVersionRow(rawCreated)
    logDocumentEvent({
      documentId: input.documentId,
      event: "document.save_intent",
      ownerId: input.ownerId,
      resultClass: "created",
    })
    return created
  })

  if (result.status === "committed") {
    if (!result.revision || !result.committedAt) {
      throw new Error("Committed save intent is missing commit metadata.")
    }
    return {
      result: {
        committedAt: result.committedAt.toISOString(),
        documentId: input.documentId,
        revision: result.revision,
        versionId: result.id,
      },
      status: "committed" as const,
    }
  }
  const upload = await createR2UploadIntent({
    byteLength: result.byteLength,
    contentType: getDocumentCodecContentType(
      DesignerDocumentCodecSchema.parse(result.codec)
    ),
    key: result.r2Key,
    sha256: result.sha256,
  })
  return {
    ...upload,
    status: "upload_required" as const,
    versionId: result.id,
  }
}

export async function commitDocumentVersion(input: {
  credential: DesignerDocumentLeaseCredential
  documentId: string
  ownerId: string
  versionId: string
}) {
  const [pendingResult] = await db
    .select({ version: designerDocumentVersion })
    .from(designerDocumentVersion)
    .innerJoin(
      designerDocument,
      eq(designerDocument.id, designerDocumentVersion.documentId)
    )
    .where(
      and(
        eq(designerDocumentVersion.id, input.versionId),
        eq(designerDocumentVersion.documentId, input.documentId),
        eq(designerDocument.ownerId, input.ownerId),
        isNull(designerDocument.deletedAt)
      )
    )
    .limit(1)
  const pending = pendingResult?.version
  if (!pending) throw notFound()
  if (
    pending.status === "committed" &&
    pending.revision &&
    pending.committedAt
  ) {
    logDocumentEvent({
      documentId: input.documentId,
      event: "document.upload_commit",
      ownerId: input.ownerId,
      resultClass: "idempotent",
    })
    return {
      committedAt: pending.committedAt.toISOString(),
      documentId: input.documentId,
      revision: pending.revision,
      versionId: pending.id,
    }
  }
  if (
    pending.status === "pending" &&
    Date.now() - pending.createdAt.getTime() > PENDING_UPLOAD_MAX_AGE_MS
  ) {
    logDocumentEvent({
      documentId: input.documentId,
      event: "document.upload_commit",
      ownerId: input.ownerId,
      resultClass: "checksum_failure",
    })
    throw new DocumentServiceError(
      DesignerDocumentErrorCode.UploadExpired,
      410,
      "The upload intent has expired."
    )
  }

  let object
  try {
    object = await headR2Object(pending.r2Key)
  } catch {
    throw new DocumentServiceError(
      DesignerDocumentErrorCode.UploadExpired,
      410,
      "The uploaded document could not be found."
    )
  }
  if (
    object.ContentLength !== pending.byteLength ||
    object.Metadata?.sha256 !== pending.sha256
  ) {
    throw new DocumentServiceError(
      DesignerDocumentErrorCode.StorageUnavailable,
      503,
      "The uploaded document failed integrity verification."
    )
  }

  return dbClient.begin(async (sql) => {
    const [rawDocument] = await sql<RawDocumentRow[]>`
      select *
      from designer_document
      where id = ${input.documentId}::uuid
        and owner_id = ${input.ownerId}
        and deleted_at is null
      for update
    `
    if (!rawDocument) throw notFound()
    const document = mapDocumentRow(rawDocument)
    const [rawVersion] = await sql<RawVersionRow[]>`
      select *
      from designer_document_version
      where id = ${input.versionId}::uuid
        and document_id = ${input.documentId}::uuid
      for update
    `
    if (!rawVersion) throw notFound()
    const version = mapVersionRow(rawVersion)
    if (version.status === "committed" && version.revision) {
      logDocumentEvent({
        documentId: input.documentId,
        event: "document.upload_commit",
        ownerId: input.ownerId,
        resultClass: "idempotent",
      })
      return {
        committedAt: version.committedAt!.toISOString(),
        documentId: input.documentId,
        revision: version.revision,
        versionId: version.id,
      }
    }

    await assertLease(sql, input.documentId, input.credential)
    if (document.revision !== version.baseRevision) {
      throw revisionConflict()
    }

    const revision = document.revision + 1
    const committedAt = new Date()
    const committedAtIso = serializePostgresTimestamp(
      committedAt,
      "designer_document_version.committed_at"
    )
    await sql`
      update designer_document_version
      set
        revision = ${revision},
        status = 'committed',
        etag = ${object.ETag ?? null},
        committed_at = ${committedAtIso}::timestamptz
      where id = ${version.id}::uuid
    `
    await sql`
      update designer_document
      set
        current_version_id = ${version.id}::uuid,
        revision = ${revision},
        updated_at = ${committedAtIso}::timestamptz
      where id = ${input.documentId}::uuid
    `
    logDocumentEvent({
      documentId: input.documentId,
      event: "document.upload_commit",
      ownerId: input.ownerId,
      resultClass: "committed",
    })
    return {
      committedAt: committedAtIso,
      documentId: input.documentId,
      revision,
      versionId: version.id,
    }
  })
}

export async function createDownloadIntent(
  ownerId: string,
  documentId: string,
  versionId?: string
) {
  const document = await ownedDocument(ownerId, documentId)
  const selectedVersionId = versionId ?? document.currentVersionId
  if (!selectedVersionId) return null
  const [version] = await db
    .select()
    .from(designerDocumentVersion)
    .where(
      and(
        eq(designerDocumentVersion.id, selectedVersionId),
        eq(designerDocumentVersion.documentId, documentId),
        eq(designerDocumentVersion.status, "committed")
      )
    )
    .limit(1)
  if (!version) throw notFound()
  const download = await createR2DownloadIntent(version.r2Key)
  return {
    byteLength: version.byteLength,
    codec: DesignerDocumentCodecSchema.parse(version.codec),
    ...download,
    sha256: version.sha256,
    versionId: version.id,
  }
}

export async function listDocumentVersions(
  ownerId: string,
  documentId: string
) {
  await ownedDocument(ownerId, documentId)
  const versions = await db
    .select()
    .from(designerDocumentVersion)
    .where(
      and(
        eq(designerDocumentVersion.documentId, documentId),
        eq(designerDocumentVersion.status, "committed")
      )
    )
    .orderBy(desc(designerDocumentVersion.revision))
    .limit(500)
  return versions.flatMap((version) =>
    version.revision && version.committedAt
      ? [
          {
            byteLength: version.byteLength,
            codec: DesignerDocumentCodecSchema.parse(version.codec),
            committedAt: version.committedAt.toISOString(),
            id: version.id,
            revision: version.revision,
            sha256: version.sha256,
            source: DesignerDocumentVersionSourceSchema.parse(version.source),
          },
        ]
      : []
  )
}

export async function restoreDocumentVersion(input: {
  baseRevision: number
  credential: DesignerDocumentLeaseCredential
  documentId: string
  ownerId: string
  versionId: string
}) {
  const document = await ownedDocument(input.ownerId, input.documentId)
  if (document.revision !== input.baseRevision) throw revisionConflict()
  await dbClient.begin((sql) =>
    assertLease(sql, input.documentId, input.credential)
  )
  const [source] = await db
    .select()
    .from(designerDocumentVersion)
    .where(
      and(
        eq(designerDocumentVersion.id, input.versionId),
        eq(designerDocumentVersion.documentId, input.documentId),
        eq(designerDocumentVersion.status, "committed")
      )
    )
    .limit(1)
  if (!source) throw notFound()

  const newVersionId = randomUUID()
  const destinationKey = getDocumentVersionObjectKey(
    input.ownerId,
    input.documentId,
    newVersionId,
    DesignerDocumentCodecSchema.parse(source.codec)
  )
  await copyR2Object(source.r2Key, destinationKey)

  await db.insert(designerDocumentVersion).values({
    baseRevision: input.baseRevision,
    byteLength: source.byteLength,
    clientSaveId: randomUUID(),
    codec: source.codec,
    documentId: input.documentId,
    id: newVersionId,
    r2Key: destinationKey,
    sha256: source.sha256,
    source: "restore",
    status: "pending",
  })
  return commitDocumentVersion({
    credential: input.credential,
    documentId: input.documentId,
    ownerId: input.ownerId,
    versionId: newVersionId,
  })
}
