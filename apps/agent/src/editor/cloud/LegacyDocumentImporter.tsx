"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import {
  IndexedDbDocumentStore,
  isStoredDocument,
  type StoredDocumentV1,
} from "@/editor/persistence/document-store"

import {
  acquireCloudDocumentLease,
  createCloudDocument,
  releaseCloudDocumentLease,
  saveCloudDocumentSnapshot,
  sha256Hex,
} from "./document-client"

type Candidate = {
  current: StoredDocumentV1 | null
  previous: StoredDocumentV1 | null
  roomId: string
  store: IndexedDbDocumentStore
}

function download(document: StoredDocumentV1) {
  const bytes = document.data.slice().buffer
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/octet-stream" })
  )
  const anchor = window.document.createElement("a")
  anchor.href = url
  anchor.download = `${document.title || "designer-recovery"}.fig`
  anchor.click()
  URL.revokeObjectURL(url)
}

async function legacyClientSaveId(
  document: StoredDocumentV1,
  generation: "current" | "previous"
) {
  const fingerprint = await sha256Hex(document.data)
  const digest = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`${fingerprint}:${generation}`)
    )
  )
  const bytes = digest.slice(0, 16)
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
  const hex = Array.from(bytes, (value) =>
    value.toString(16).padStart(2, "0")
  ).join("")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function LegacyDocumentImporter({ onImported }: { onImported(): void }) {
  const router = useRouter()
  const [candidate, setCandidate] = useState<Candidate | null>(null)
  const [state, setState] = useState<
    "checking" | "ready" | "importing" | "error" | "dismissed"
  >("checking")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      if (!("indexedDB" in window)) {
        if (active) setState("dismissed")
        return
      }
      if (indexedDB.databases) {
        const databases = await indexedDB.databases()
        if (
          !databases.some((database) => database.name === "designer-editor")
        ) {
          if (active) setState("dismissed")
          return
        }
      }
      const store = new IndexedDbDocumentStore()
      const [generations, roomId] = await Promise.all([
        store.loadGenerations(),
        store.getOrCreateBridgeRoomId(),
      ])
      const current =
        isStoredDocument(generations.current) &&
        generations.current.codec === "open-pencil-fig"
          ? generations.current
          : null
      const previous =
        isStoredDocument(generations.previous) &&
        generations.previous.codec === "open-pencil-fig"
          ? generations.previous
          : null
      if (!current && !previous) {
        if (active) setState("dismissed")
        return
      }
      if (active) {
        setCandidate({ current, previous, roomId, store })
        setState("ready")
      }
    })().catch((reason) => {
      if (active) {
        setError(
          reason instanceof Error
            ? reason.message
            : "Unable to inspect local design"
        )
        setState("error")
      }
    })
    return () => {
      active = false
    }
  }, [])

  if (state === "checking" || state === "dismissed" || !candidate) return null

  const preferred = candidate.current ?? candidate.previous
  if (!preferred) return null

  return (
    <section className="mb-8 rounded-editor-panel border border-editor-border bg-editor-panel p-5 shadow-editor-panel">
      <h2 className="text-ui-title font-semibold text-editor-text">
        Local design found
      </h2>
      <p className="mt-1 text-ui-title text-editor-text-muted">
        Import “{preferred.title}” into private cloud storage. Its existing MCP
        room URL will be preserved, and the local database will be deleted only
        after the upload is verified.
      </p>
      {error && <p className="mt-3 text-ui-title text-destructive">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          className="rounded-editor-control bg-editor-text px-4 py-2 text-ui-title font-semibold text-editor-panel transition-opacity hover:opacity-85 disabled:opacity-50"
          disabled={state === "importing"}
          onClick={() => {
            setState("importing")
            setError(null)
            void (async () => {
              const fingerprint = await sha256Hex(preferred.data)
              const document = await createCloudDocument({
                legacyFingerprint: fingerprint,
                legacyRoomId: candidate.roomId,
                title: preferred.title,
              })
              const clientId = crypto.randomUUID()
              const lease = await acquireCloudDocumentLease(
                document.id,
                clientId,
                "takeover"
              )
              try {
                let revision = document.revision
                const ordered = [
                  candidate.previous
                    ? ({
                        generation: "previous",
                        value: candidate.previous,
                      } as const)
                    : null,
                  candidate.current
                    ? ({
                        generation: "current",
                        value: candidate.current,
                      } as const)
                    : null,
                ].filter(
                  (
                    value
                  ): value is {
                    generation: "current" | "previous"
                    value: StoredDocumentV1
                  } => Boolean(value)
                )
                for (const local of ordered) {
                  const committed = await saveCloudDocumentSnapshot({
                    baseRevision: revision,
                    clientSaveId: await legacyClientSaveId(
                      local.value,
                      local.generation
                    ),
                    codec: "open-pencil-fig",
                    credential: lease,
                    data: local.value.data,
                    documentId: document.id,
                    source: "legacy_import",
                  })
                  revision = Math.max(revision, committed.revision)
                }
              } finally {
                await releaseCloudDocumentLease(document.id, lease).catch(
                  () => undefined
                )
              }
              await candidate.store.deleteDatabase()
              onImported()
              router.push(`/design/${document.id}`)
            })().catch((reason) => {
              setError(
                reason instanceof Error ? reason.message : "Import failed"
              )
              setState("error")
            })
          }}
          type="button"
        >
          {state === "importing" ? "Importing…" : "Import local design"}
        </button>
        <button
          className="rounded-editor-control border border-editor-border bg-editor-control px-4 py-2 text-ui-title text-editor-text hover:bg-editor-control-hover"
          onClick={() => download(preferred)}
          type="button"
        >
          Download .fig
        </button>
        <button
          className="rounded-editor-control px-4 py-2 text-ui-title text-editor-text-muted hover:bg-editor-control-hover hover:text-editor-text"
          onClick={() => setState("dismissed")}
          type="button"
        >
          Later
        </button>
      </div>
    </section>
  )
}
