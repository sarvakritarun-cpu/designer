import type { DesignerDocumentViewState } from "@workspace/agent-contracts"

import { designerDocument, designerDocumentVersion } from "@/db/auth-schema"

type DocumentRow = typeof designerDocument.$inferSelect
type VersionRow = typeof designerDocumentVersion.$inferSelect

type RawBigInt = bigint | number | string
type RawTimestamp = Date | string

export type RawDocumentRow = {
  created_at: RawTimestamp
  current_version_id: string | null
  deleted_at: RawTimestamp | null
  id: string
  owner_id: string
  revision: RawBigInt
  room_id: string
  title: string
  updated_at: RawTimestamp
  view_state: DesignerDocumentViewState
}

export type RawVersionRow = {
  base_revision: RawBigInt
  byte_length: RawBigInt
  client_save_id: string
  codec: string
  committed_at: RawTimestamp | null
  created_at: RawTimestamp
  document_id: string
  etag: string | null
  id: string
  r2_key: string
  revision: RawBigInt | null
  sha256: string
  source: string
  status: string
}

function safeInteger(value: RawBigInt, field: string) {
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`${field} is outside the supported integer range.`)
  }
  return parsed
}

function dateValue(value: RawTimestamp, field: string) {
  const parsed = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${field} is not a valid timestamp.`)
  }
  return parsed
}

export function serializePostgresTimestamp(value: Date, field: string) {
  if (Number.isNaN(value.getTime())) {
    throw new Error(`${field} is not a valid timestamp.`)
  }
  return value.toISOString()
}

export function mapDocumentRow(row: RawDocumentRow): DocumentRow {
  return {
    createdAt: dateValue(row.created_at, "designer_document.created_at"),
    currentVersionId: row.current_version_id,
    deletedAt:
      row.deleted_at === null
        ? null
        : dateValue(row.deleted_at, "designer_document.deleted_at"),
    id: row.id,
    ownerId: row.owner_id,
    revision: safeInteger(row.revision, "designer_document.revision"),
    roomId: row.room_id,
    title: row.title,
    updatedAt: dateValue(row.updated_at, "designer_document.updated_at"),
    viewState: row.view_state,
  }
}

export function mapVersionRow(row: RawVersionRow): VersionRow {
  return {
    baseRevision: safeInteger(
      row.base_revision,
      "designer_document_version.base_revision"
    ),
    byteLength: safeInteger(
      row.byte_length,
      "designer_document_version.byte_length"
    ),
    clientSaveId: row.client_save_id,
    codec: row.codec,
    committedAt:
      row.committed_at === null
        ? null
        : dateValue(row.committed_at, "designer_document_version.committed_at"),
    createdAt: dateValue(
      row.created_at,
      "designer_document_version.created_at"
    ),
    documentId: row.document_id,
    etag: row.etag,
    id: row.id,
    r2Key: row.r2_key,
    revision:
      row.revision === null
        ? null
        : safeInteger(row.revision, "designer_document_version.revision"),
    sha256: row.sha256,
    source: row.source,
    status: row.status,
  }
}
