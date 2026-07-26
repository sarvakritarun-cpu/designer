import { createHash } from "node:crypto"

import type {
  BridgeRoomId,
  BridgeTarget,
  CreateAgentBridgeTicketRequest,
} from "@workspace/agent-contracts"

import { dbClient } from "@/db/client"

type ProfileRow = {
  room_id: string
}

type BridgeDocumentRow = {
  client_id: string | null
  document_id: string
  expires_at: Date | string | null
  room_id: string
  title: string
  token_hash: string | null
}

function hashLeaseToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

function timestampMs(value: Date | string | null) {
  if (!value) return 0
  const result = value instanceof Date ? value.getTime() : Date.parse(value)
  return Number.isFinite(result) ? result : 0
}

export async function ensureDesignerBridgeProfile(ownerId: string) {
  const existing = await findDesignerBridgeProfileRoom(ownerId)
  if (existing) return existing

  const [inserted] = await dbClient<ProfileRow[]>`
    insert into designer_bridge_profile (owner_id, room_id)
    values (${ownerId}, gen_random_uuid())
    on conflict (owner_id) do nothing
    returning room_id
  `
  if (inserted) return inserted.room_id as BridgeRoomId

  const raced = await findDesignerBridgeProfileRoom(ownerId)
  if (!raced) throw new Error("Unable to create the editor bridge profile.")
  return raced
}

export async function findDesignerBridgeProfileRoom(ownerId: string) {
  const [row] = await dbClient<ProfileRow[]>`
    select room_id
    from designer_bridge_profile
    where owner_id = ${ownerId}
    limit 1
  `
  return (row?.room_id as BridgeRoomId | undefined) ?? null
}

export async function findOwnedLegacyDocumentTarget(
  ownerId: string,
  legacyRoomId: string
) {
  const [row] = await dbClient<{ document_id: string }[]>`
    select id as document_id
    from designer_document
    where owner_id = ${ownerId}
      and room_id = ${legacyRoomId}::uuid
      and deleted_at is null
    limit 1
  `
  return row?.document_id ?? null
}

async function bridgeDocument(ownerId: string, documentId: string) {
  const [row] = await dbClient<BridgeDocumentRow[]>`
    select
      document.id as document_id,
      document.room_id,
      document.title,
      lease.client_id,
      lease.token_hash,
      lease.expires_at
    from designer_document document
    left join designer_document_edit_lease lease
      on lease.document_id = document.id
    where document.owner_id = ${ownerId}
      and document.id = ${documentId}::uuid
      and document.deleted_at is null
    limit 1
  `
  return row ?? null
}

export async function authorizeBridgeTicket(
  ownerId: string,
  request: CreateAgentBridgeTicketRequest
) {
  const document = await bridgeDocument(ownerId, request.documentId)
  if (!document) return null
  if (
    document.client_id !== request.clientId ||
    document.token_hash !== hashLeaseToken(request.leaseToken) ||
    timestampMs(document.expires_at) <= Date.now()
  ) {
    return null
  }

  return {
    documentId: document.document_id,
    title: document.title,
  }
}

export async function validateBridgeTargetLease(
  ownerId: string,
  target: BridgeTarget
) {
  const document = await bridgeDocument(ownerId, target.documentId)
  return Boolean(
    document &&
    document.client_id === target.clientId &&
    timestampMs(document.expires_at) > Date.now()
  )
}
