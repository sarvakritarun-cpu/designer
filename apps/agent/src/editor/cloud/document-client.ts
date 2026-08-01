"use client"

import {
  CommitDesignerDocumentVersionResponseSchema,
  CreateDesignerDocumentResponseSchema,
  CreateDesignerSaveIntentResponseSchema,
  DesignerDocumentApiErrorSchema,
  DesignerDocumentDetailSchema,
  DesignerDocumentDownloadIntentResponseSchema,
  DesignerDocumentLeaseResponseSchema,
  DesignerDocumentListResponseSchema,
  DesignerDocumentVersionListResponseSchema,
  type DesignerDocumentDetail,
  type DesignerDocumentCodec,
  type DesignerDocumentLeaseCredential,
  type DesignerDocumentVersionSource,
  type DesignerDocumentViewState,
} from "@workspace/agent-contracts"

export class CloudDocumentError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string
  ) {
    super(message)
  }
}

async function apiError(response: Response) {
  try {
    const parsed = DesignerDocumentApiErrorSchema.safeParse(
      await response.json()
    )
    if (parsed.success) {
      return new CloudDocumentError(
        parsed.data.error.code,
        response.status,
        parsed.data.error.message
      )
    }
  } catch {
    // Fall through to the status-based error.
  }
  return new CloudDocumentError(
    "STORAGE_UNAVAILABLE",
    response.status,
    `Document request failed with status ${response.status}.`
  )
}

async function apiJson(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(path, {
    credentials: "same-origin",
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  })
  if (!response.ok) throw await apiError(response)
  return response.status === 204 ? null : response.json()
}

export async function sha256Hex(data: Uint8Array) {
  const copy = data.slice().buffer
  const digest = await crypto.subtle.digest("SHA-256", copy)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

export async function listCloudDocuments(options?: {
  cursor?: string
  deleted?: boolean
}) {
  const query = new URLSearchParams()
  if (options?.cursor) query.set("cursor", options.cursor)
  if (options?.deleted) query.set("deleted", "1")
  const suffix = query.size ? `?${query}` : ""
  return DesignerDocumentListResponseSchema.parse(
    await apiJson(`/api/documents${suffix}`)
  )
}

export async function createCloudDocument(
  input: {
    legacyFingerprint?: string
    legacyRoomId?: string
    title?: string
  } = {}
) {
  return CreateDesignerDocumentResponseSchema.parse(
    await apiJson("/api/documents", {
      body: JSON.stringify(input),
      method: "POST",
    })
  ).document
}

export async function getCloudDocument(documentId: string) {
  return CreateDesignerDocumentResponseSchema.parse(
    await apiJson(`/api/documents/${encodeURIComponent(documentId)}`)
  ).document
}

export async function updateCloudDocument(
  documentId: string,
  input: { title?: string; viewState?: DesignerDocumentViewState }
) {
  return CreateDesignerDocumentResponseSchema.parse(
    await apiJson(`/api/documents/${encodeURIComponent(documentId)}`, {
      body: JSON.stringify(input),
      method: "PATCH",
    })
  ).document
}

export async function deleteCloudDocument(documentId: string) {
  await apiJson(`/api/documents/${encodeURIComponent(documentId)}`, {
    method: "DELETE",
  })
}

export async function restoreCloudDocument(documentId: string) {
  return CreateDesignerDocumentResponseSchema.parse(
    await apiJson(`/api/documents/${encodeURIComponent(documentId)}/restore`, {
      method: "POST",
    })
  ).document
}

export async function acquireCloudDocumentLease(
  documentId: string,
  clientId: string,
  action: "acquire" | "takeover" = "acquire"
) {
  return DesignerDocumentLeaseResponseSchema.parse(
    await apiJson(`/api/documents/${encodeURIComponent(documentId)}/lease`, {
      body: JSON.stringify({ action, clientId }),
      method: "POST",
    })
  )
}

export function leaseCredentialPayload(
  credential: DesignerDocumentLeaseCredential
): DesignerDocumentLeaseCredential {
  return {
    clientId: credential.clientId,
    leaseToken: credential.leaseToken,
  }
}

export async function heartbeatCloudDocumentLease(
  documentId: string,
  credential: DesignerDocumentLeaseCredential
) {
  return DesignerDocumentLeaseResponseSchema.parse(
    await apiJson(
      `/api/documents/${encodeURIComponent(documentId)}/lease/heartbeat`,
      {
        body: JSON.stringify(leaseCredentialPayload(credential)),
        method: "POST",
      }
    )
  )
}

export async function releaseCloudDocumentLease(
  documentId: string,
  credential: DesignerDocumentLeaseCredential
) {
  await apiJson(`/api/documents/${encodeURIComponent(documentId)}/lease`, {
    body: JSON.stringify(leaseCredentialPayload(credential)),
    method: "DELETE",
  })
}

export async function loadCloudDocumentSnapshot(
  document: DesignerDocumentDetail,
  versionId?: string
) {
  if (!versionId && !document.currentVersionId) return null
  const query = versionId ? `?versionId=${encodeURIComponent(versionId)}` : ""
  const response = await fetch(
    `/api/documents/${encodeURIComponent(document.id)}/download-intent${query}`,
    { credentials: "same-origin", method: "POST" }
  )
  if (!response.ok) throw await apiError(response)
  if (response.status === 204) return null
  const intent = DesignerDocumentDownloadIntentResponseSchema.parse(
    await response.json()
  )
  const object = await fetch(intent.downloadUrl, { credentials: "omit" })
  if (!object.ok) {
    throw new CloudDocumentError(
      "STORAGE_UNAVAILABLE",
      object.status,
      "The saved design could not be downloaded."
    )
  }
  const data = new Uint8Array(await object.arrayBuffer())
  if (
    data.byteLength !== intent.byteLength ||
    (await sha256Hex(data)) !== intent.sha256
  ) {
    throw new CloudDocumentError(
      "STORAGE_UNAVAILABLE",
      503,
      "The saved design failed integrity verification."
    )
  }
  return {
    codec: intent.codec,
    data,
    sha256: intent.sha256,
    versionId: intent.versionId,
  }
}

export async function saveCloudDocumentSnapshot(input: {
  baseRevision: number
  clientSaveId: string
  codec: DesignerDocumentCodec
  credential: DesignerDocumentLeaseCredential
  data: Uint8Array
  documentId: string
  sha256?: string
  source?: Extract<
    DesignerDocumentVersionSource,
    "autosave" | "legacy_import" | "migration"
  >
}) {
  const sha256 = input.sha256 ?? (await sha256Hex(input.data))
  const intent = CreateDesignerSaveIntentResponseSchema.parse(
    await apiJson(
      `/api/documents/${encodeURIComponent(input.documentId)}/save-intents`,
      {
        body: JSON.stringify({
          ...leaseCredentialPayload(input.credential),
          baseRevision: input.baseRevision,
          byteLength: input.data.byteLength,
          clientSaveId: input.clientSaveId,
          codec: input.codec,
          sha256,
          source: input.source ?? "autosave",
        }),
        method: "POST",
      }
    )
  )
  if (intent.status === "committed") {
    return intent.result
  }
  const upload = await fetch(intent.uploadUrl, {
    body: input.data.slice().buffer,
    credentials: "omit",
    headers: intent.headers,
    method: "PUT",
  })
  if (!upload.ok && upload.status !== 412) {
    throw new CloudDocumentError(
      "STORAGE_UNAVAILABLE",
      upload.status,
      "The design upload failed."
    )
  }
  return CommitDesignerDocumentVersionResponseSchema.parse(
    await apiJson(
      `/api/documents/${encodeURIComponent(input.documentId)}/versions/${encodeURIComponent(intent.versionId)}/commit`,
      {
        body: JSON.stringify({
          ...leaseCredentialPayload(input.credential),
          etag: upload.headers.get("etag") ?? undefined,
        }),
        method: "POST",
      }
    )
  )
}

export async function listCloudDocumentVersions(documentId: string) {
  return DesignerDocumentVersionListResponseSchema.parse(
    await apiJson(`/api/documents/${encodeURIComponent(documentId)}/versions`)
  ).versions
}

export async function restoreCloudDocumentVersion(input: {
  baseRevision: number
  credential: DesignerDocumentLeaseCredential
  documentId: string
  versionId: string
}) {
  return CommitDesignerDocumentVersionResponseSchema.parse(
    await apiJson(
      `/api/documents/${encodeURIComponent(input.documentId)}/versions/${encodeURIComponent(input.versionId)}/restore`,
      {
        body: JSON.stringify({
          ...leaseCredentialPayload(input.credential),
          baseRevision: input.baseRevision,
        }),
        method: "POST",
      }
    )
  )
}

export function parseCloudDocument(value: unknown) {
  return DesignerDocumentDetailSchema.parse(value)
}
