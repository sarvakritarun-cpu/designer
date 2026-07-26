"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { parseFigFile } from "@open-pencil/core/io/formats/fig"
import { fontManager } from "@open-pencil/core/text"

import { OpenPencilProvider, type Editor } from "@workspace/open-pencil-react"
import type {
  DesignerDocumentDetail,
  DesignerDocumentLeaseCredential,
  DesignerDocumentVersionId,
} from "@workspace/agent-contracts"
import { AgentBridgeProvider } from "@/agent/AgentBridgeProvider"
import { AccountMenu } from "@/auth/AccountMenu"
import { EditorApp } from "@/editor/EditorApp"
import { CanvasSkeleton } from "@/editor/canvas/EditorCanvas"
import { createAppEditor, setEditorDocumentTitle } from "@/editor/create-editor"

import {
  acquireCloudDocumentLease,
  CloudDocumentError,
  getCloudDocument,
  heartbeatCloudDocumentLease,
  listCloudDocumentVersions,
  loadCloudDocumentSnapshot,
  releaseCloudDocumentLease,
  restoreCloudDocumentVersion,
  updateCloudDocument,
} from "./document-client"
import {
  type CloudSaveState,
  useCloudDocumentPersistence,
} from "./use-cloud-document-persistence"

const LEASE_HEARTBEAT_MS = 15_000

type ReadyState = {
  document: DesignerDocumentDetail
  editor: Editor
}

function saveLabel(state: CloudSaveState) {
  switch (state) {
    case "saved":
      return "Saved"
    case "saving":
      return "Saving…"
    case "offline":
      return "Offline — changes are not saved"
    case "lease-lost":
      return "Read only — editing moved to another session"
    default:
      return "Save failed — retrying"
  }
}

async function createEditorSession(documentId: string): Promise<ReadyState> {
  const document = await getCloudDocument(documentId)
  const bytes = await loadCloudDocumentSnapshot(document)
  if (!bytes) {
    const editor = createAppEditor()
    editor.state.documentName = document.title
    return { document, editor }
  }
  const graph = await parseFigFile(bytes.slice().buffer, { populate: "all" })
  return {
    document,
    editor: createAppEditor(graph, {
      activePageId: document.viewState.activePageId,
      activePageIndex: document.viewState.activePageIndex,
      documentTitle: document.title,
      viewport: {
        panX: document.viewState.panX,
        panY: document.viewState.panY,
        zoom: document.viewState.zoom,
      },
    }),
  }
}

function VersionHistory(input: {
  credential: DesignerDocumentLeaseCredential
  documentId: string
  onClose(): void
  revision: number
}) {
  const [versions, setVersions] = useState<
    Awaited<ReturnType<typeof listCloudDocumentVersions>>
  >([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void listCloudDocumentVersions(input.documentId)
      .then(setVersions)
      .catch((reason) =>
        setError(reason instanceof Error ? reason.message : "Unable to load")
      )
  }, [input.documentId])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6">
      <section className="max-h-[70vh] w-full max-w-lg overflow-auto rounded-2xl border border-white/10 bg-zinc-950 p-5 text-zinc-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Version history</h2>
          <button
            className="rounded-lg px-3 py-1 text-sm hover:bg-white/10"
            onClick={input.onClose}
            type="button"
          >
            Close
          </button>
        </div>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <div className="space-y-2">
          {versions.map((version) => (
            <div
              className="flex items-center justify-between rounded-xl border border-white/10 p-3"
              key={version.id}
            >
              <div>
                <p className="text-sm font-medium">
                  Revision {version.revision}
                </p>
                <p className="text-xs text-zinc-400">
                  {new Date(version.committedAt).toLocaleString()} ·{" "}
                  {version.source}
                </p>
              </div>
              {version.revision !== input.revision && (
                <button
                  className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-black"
                  onClick={() => {
                    void restoreCloudDocumentVersion({
                      baseRevision: input.revision,
                      credential: input.credential,
                      documentId: input.documentId,
                      versionId: version.id as DesignerDocumentVersionId,
                    })
                      .then(() => window.location.reload())
                      .catch((reason) =>
                        setError(
                          reason instanceof Error
                            ? reason.message
                            : "Restore failed"
                        )
                      )
                  }}
                  type="button"
                >
                  Restore
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function ReadyEditor({
  dualWriteLegacy,
  initial,
}: {
  dualWriteLegacy: boolean
  initial: ReadyState
}) {
  const clientId = useMemo(() => crypto.randomUUID(), [])
  const [document, setDocument] = useState(initial.document)
  const [title, setTitle] = useState(initial.document.title)
  const [credential, setCredential] =
    useState<DesignerDocumentLeaseCredential | null>(null)
  const [leasePending, setLeasePending] = useState(true)
  const [leaseConflict, setLeaseConflict] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)

  useEffect(() => {
    let active = true
    void acquireCloudDocumentLease(document.id, clientId)
      .then((lease) => {
        if (active) {
          setCredential(lease)
          setLeasePending(false)
        }
      })
      .catch((error) => {
        if (
          active &&
          error instanceof CloudDocumentError &&
          error.code === "LEASE_CONFLICT"
        ) {
          setLeaseConflict(true)
          setLeasePending(false)
          return
        }
        if (active) {
          setLeaseConflict(true)
          setLeasePending(false)
        }
      })
    return () => {
      active = false
    }
  }, [clientId, document.id])

  const persistence = useCloudDocumentPersistence({
    credential,
    documentId: document.id,
    documentTitle: title,
    dualWriteLegacy,
    editor: initial.editor,
    initialRevision: document.revision,
    onLeaseLost: () => {
      setCredential(null)
      setLeaseConflict(true)
    },
    roomId: document.roomId,
  })

  useEffect(() => {
    if (!credential) return
    const heartbeat = window.setInterval(() => {
      void heartbeatCloudDocumentLease(document.id, credential).catch(
        (error) => {
          if (
            error instanceof CloudDocumentError &&
            error.code === "LEASE_LOST"
          ) {
            setCredential(null)
            setLeaseConflict(true)
          }
        }
      )
    }, LEASE_HEARTBEAT_MS)
    return () => {
      window.clearInterval(heartbeat)
      void releaseCloudDocumentLease(document.id, credential).catch(
        () => undefined
      )
    }
  }, [credential, document.id])

  const takeOver = useCallback(async () => {
    setLeasePending(true)
    try {
      const lease = await acquireCloudDocumentLease(
        document.id,
        clientId,
        "takeover"
      )
      setCredential(lease)
      setLeaseConflict(false)
    } finally {
      setLeasePending(false)
    }
  }, [clientId, document.id])

  const commitTitle = useCallback(
    (nextTitle: string) => {
      setEditorDocumentTitle(initial.editor, nextTitle)
      setTitle(nextTitle)
      void updateCloudDocument(document.id, { title: nextTitle }).then(
        setDocument
      )
    },
    [document.id, initial.editor]
  )

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("test")) {
      return undefined
    }
    window.openPencilReactPhase1 = { editor: initial.editor }
    return () => {
      delete window.openPencilReactPhase1
    }
  }, [initial.editor])

  const editable = Boolean(credential) && !leaseConflict
  const editor = (
    <OpenPencilProvider editor={initial.editor}>
      <EditorApp
        documentTitle={title}
        editor={initial.editor}
        onDocumentTitleCommit={commitTitle}
        readOnly={!editable}
      />
      <AccountMenu />
    </OpenPencilProvider>
  )

  return (
    <>
      {editable && credential ? (
        <AgentBridgeProvider
          editor={initial.editor}
          roomId={document.roomId}
          roomIsEphemeral={false}
        >
          {editor}
        </AgentBridgeProvider>
      ) : (
        editor
      )}
      <div className="fixed top-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-zinc-950/90 px-3 py-1.5 text-xs text-zinc-300 shadow-lg backdrop-blur">
        <span>
          {editable
            ? saveLabel(persistence.saveState)
            : leasePending
              ? "Connecting…"
              : "Read only"}
        </span>
        {editable && (
          <button
            className="text-zinc-400 hover:text-white"
            onClick={() => setHistoryOpen(true)}
            type="button"
          >
            History
          </button>
        )}
      </div>
      {leaseConflict && !leasePending && (
        <div className="fixed inset-x-0 bottom-6 z-40 mx-auto flex w-fit items-center gap-3 rounded-2xl border border-amber-400/20 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 shadow-xl">
          <span>This design is open in another tab or device.</span>
          <button
            className="rounded-lg bg-amber-300 px-3 py-1.5 font-semibold text-black"
            onClick={() => void takeOver()}
            type="button"
          >
            Take over editing
          </button>
        </div>
      )}
      {historyOpen && credential && (
        <VersionHistory
          credential={credential}
          documentId={document.id}
          onClose={() => setHistoryOpen(false)}
          revision={persistence.revisionRef.current}
        />
      )}
    </>
  )
}

export function CloudDesignerApp({
  documentId,
  dualWriteLegacy,
}: {
  documentId: string
  dualWriteLegacy: boolean
}) {
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "ready"; value: ReadyState }
    | { error: string; kind: "error" }
  >({ kind: "loading" })

  useEffect(() => {
    fontManager.setDownloadedFontCache(null)
    let active = true
    void createEditorSession(documentId)
      .then((value) => {
        if (active) setState({ kind: "ready", value })
      })
      .catch((error) => {
        if (active) {
          setState({
            error:
              error instanceof Error ? error.message : "Unable to load design",
            kind: "error",
          })
        }
      })
    return () => {
      active = false
    }
  }, [documentId])

  if (state.kind === "loading") {
    return (
      <main className="relative h-dvh w-dvw overflow-hidden bg-editor-canvas text-editor-text">
        <CanvasSkeleton />
      </main>
    )
  }
  if (state.kind === "error") {
    return (
      <main className="flex h-dvh items-center justify-center bg-zinc-950 p-6 text-zinc-100">
        <div className="max-w-md rounded-2xl border border-red-400/20 bg-red-950/20 p-6">
          <h1 className="text-lg font-semibold">Couldn’t open this design</h1>
          <p className="mt-2 text-sm text-zinc-300">{state.error}</p>
          <Link className="mt-4 inline-block underline" href="/">
            Return to designs
          </Link>
        </div>
      </main>
    )
  }
  return <ReadyEditor dualWriteLegacy={dualWriteLegacy} initial={state.value} />
}
