import { and, asc, eq, inArray, isNotNull, lt, or } from "drizzle-orm"
import {
  DesignerDocumentVersionSourceSchema,
  type DesignerDocumentVersionSource,
} from "@workspace/agent-contracts"

import {
  designerAsset,
  designerDocument,
  designerDocumentVersion,
} from "@/db/auth-schema"
import { db } from "@/db/client"
import { deleteR2Objects, listR2Objects } from "@/storage/r2"

const DAY_MS = 24 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000
const FIVE_MINUTES_MS = 5 * 60 * 1000
const MAX_PENDING_DELETIONS = 100
const MAX_DOCUMENTS_PER_RUN = 50
const MAX_ORPHAN_CANDIDATES = 100

export type RetentionVersion = {
  committedAt: Date
  id: string
  source: DesignerDocumentVersionSource
}

export function selectRetainedVersionIds(
  versions: readonly RetentionVersion[],
  currentVersionId: string | null,
  now = new Date()
) {
  const retained = new Set<string>()
  if (currentVersionId) retained.add(currentVersionId)
  const fiveMinuteBuckets = new Set<number>()
  const hourBuckets = new Set<string>()
  const dayBuckets = new Set<string>()
  const ordered = [...versions].sort(
    (a, b) => b.committedAt.getTime() - a.committedAt.getTime()
  )

  for (const version of ordered
    .filter((candidate) => candidate.source === "autosave")
    .slice(0, 2)) {
    retained.add(version.id)
  }
  const legacyImport = ordered.find(
    (candidate) => candidate.source === "legacy_import"
  )
  if (legacyImport) retained.add(legacyImport.id)

  for (const version of ordered) {
    const age = now.getTime() - version.committedAt.getTime()
    if (
      age <= 30 * DAY_MS &&
      (version.source === "migration" || version.source === "restore")
    ) {
      retained.add(version.id)
      continue
    }
    if (age <= HOUR_MS) {
      retained.add(version.id)
      continue
    }
    if (age <= DAY_MS) {
      const bucket = Math.floor(version.committedAt.getTime() / FIVE_MINUTES_MS)
      if (!fiveMinuteBuckets.has(bucket)) {
        fiveMinuteBuckets.add(bucket)
        retained.add(version.id)
      }
      continue
    }
    if (age <= 7 * DAY_MS) {
      const bucket = version.committedAt.toISOString().slice(0, 13)
      if (!hourBuckets.has(bucket)) {
        hourBuckets.add(bucket)
        retained.add(version.id)
      }
      continue
    }
    if (age <= 30 * DAY_MS) {
      const bucket = version.committedAt.toISOString().slice(0, 10)
      if (!dayBuckets.has(bucket)) {
        dayBuckets.add(bucket)
        retained.add(version.id)
      }
    }
  }
  return retained
}

async function removeVersions(
  versions: ReadonlyArray<{ id: string; r2Key: string }>
) {
  if (!versions.length) return 0
  await deleteR2Objects(versions.map((version) => version.r2Key))
  await db.delete(designerDocumentVersion).where(
    inArray(
      designerDocumentVersion.id,
      versions.map((version) => version.id)
    )
  )
  return versions.length
}

async function cleanupPendingVersions(now: Date) {
  const pending = await db
    .select({
      id: designerDocumentVersion.id,
      r2Key: designerDocumentVersion.r2Key,
    })
    .from(designerDocumentVersion)
    .where(
      and(
        eq(designerDocumentVersion.status, "pending"),
        lt(designerDocumentVersion.createdAt, new Date(now.getTime() - DAY_MS))
      )
    )
    .orderBy(asc(designerDocumentVersion.createdAt))
    .limit(MAX_PENDING_DELETIONS)
  return removeVersions(pending)
}

async function compactCommittedVersions(now: Date) {
  const documentCandidates = await db
    .selectDistinct({ documentId: designerDocumentVersion.documentId })
    .from(designerDocumentVersion)
    .where(
      and(
        eq(designerDocumentVersion.status, "committed"),
        isNotNull(designerDocumentVersion.committedAt),
        lt(
          designerDocumentVersion.committedAt,
          new Date(now.getTime() - HOUR_MS)
        )
      )
    )
    .limit(MAX_DOCUMENTS_PER_RUN)

  let deleted = 0
  for (const candidate of documentCandidates) {
    const [document] = await db
      .select({ currentVersionId: designerDocument.currentVersionId })
      .from(designerDocument)
      .where(eq(designerDocument.id, candidate.documentId))
      .limit(1)
    if (!document) continue

    const versions = await db
      .select({
        committedAt: designerDocumentVersion.committedAt,
        id: designerDocumentVersion.id,
        r2Key: designerDocumentVersion.r2Key,
        source: designerDocumentVersion.source,
      })
      .from(designerDocumentVersion)
      .where(
        and(
          eq(designerDocumentVersion.documentId, candidate.documentId),
          eq(designerDocumentVersion.status, "committed"),
          isNotNull(designerDocumentVersion.committedAt)
        )
      )

    const committed = versions.flatMap((version) =>
      version.committedAt
        ? [
            {
              ...version,
              committedAt: version.committedAt,
              source: DesignerDocumentVersionSourceSchema.parse(version.source),
            },
          ]
        : []
    )
    const retained = selectRetainedVersionIds(
      committed,
      document.currentVersionId,
      now
    )
    deleted += await removeVersions(
      committed.filter((version) => !retained.has(version.id))
    )
  }
  return deleted
}

async function cleanupTrashedDocuments(now: Date) {
  const documents = await db
    .select({ id: designerDocument.id })
    .from(designerDocument)
    .where(
      and(
        isNotNull(designerDocument.deletedAt),
        lt(designerDocument.deletedAt, new Date(now.getTime() - 30 * DAY_MS))
      )
    )
    .orderBy(asc(designerDocument.deletedAt))
    .limit(MAX_DOCUMENTS_PER_RUN)
  if (!documents.length) return 0

  const documentIds = documents.map((document) => document.id)
  const versions = await db
    .select({ r2Key: designerDocumentVersion.r2Key })
    .from(designerDocumentVersion)
    .where(inArray(designerDocumentVersion.documentId, documentIds))
  await deleteR2Objects(versions.map((version) => version.r2Key))
  await db
    .delete(designerDocument)
    .where(inArray(designerDocument.id, documentIds))
  return documents.length
}

async function cleanupQuarantineAssets(now: Date) {
  const assets = await db
    .select({
      id: designerAsset.id,
      quarantineKey: designerAsset.quarantineKey,
    })
    .from(designerAsset)
    .where(
      and(
        eq(designerAsset.status, "quarantine"),
        lt(designerAsset.updatedAt, new Date(now.getTime() - DAY_MS))
      )
    )
    .orderBy(asc(designerAsset.updatedAt))
    .limit(MAX_PENDING_DELETIONS)
  if (!assets.length) return 0

  await deleteR2Objects(
    assets.flatMap((asset) =>
      asset.quarantineKey ? [asset.quarantineKey] : []
    )
  )
  await db.delete(designerAsset).where(
    inArray(
      designerAsset.id,
      assets.map((asset) => asset.id)
    )
  )
  return assets.length
}

async function isReferencedR2Key(key: string) {
  const [version] = await db
    .select({ id: designerDocumentVersion.id })
    .from(designerDocumentVersion)
    .where(eq(designerDocumentVersion.r2Key, key))
    .limit(1)
  if (version) return true

  const [asset] = await db
    .select({ id: designerAsset.id })
    .from(designerAsset)
    .where(
      or(
        eq(designerAsset.quarantineKey, key),
        eq(designerAsset.contentKey, key),
        eq(designerAsset.thumbnailKey, key)
      )
    )
    .limit(1)
  return Boolean(asset)
}

async function cleanupOrphanObjects(now: Date) {
  const page = await listR2Objects({
    maxKeys: MAX_ORPHAN_CANDIDATES,
    prefix: "users/",
  })
  const oldEnough = (page.Contents ?? []).filter(
    (object) =>
      object.Key &&
      object.LastModified &&
      object.LastModified.getTime() < now.getTime() - DAY_MS
  )
  const orphanKeys: string[] = []
  for (const object of oldEnough) {
    if (object.Key && !(await isReferencedR2Key(object.Key))) {
      orphanKeys.push(object.Key)
    }
  }
  await deleteR2Objects(orphanKeys)
  return orphanKeys.length
}

export async function runR2StorageCleanup(now = new Date()) {
  const [
    pendingVersions,
    compactedVersions,
    trashedDocuments,
    quarantineAssets,
    orphanObjects,
  ] = await Promise.all([
    cleanupPendingVersions(now),
    compactCommittedVersions(now),
    cleanupTrashedDocuments(now),
    cleanupQuarantineAssets(now),
    cleanupOrphanObjects(now),
  ])

  return {
    compactedVersions,
    orphanObjects,
    pendingVersions,
    quarantineAssets,
    trashedDocuments,
  }
}
