"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { parseFigFile } from "@open-pencil/core/io/formats/fig"
import { fontManager } from "@open-pencil/core/text"

import { OpenPencilProvider, type Editor } from "@workspace/open-pencil-react"
import type {
  DesignerDocumentCodec,
  DesignerDocumentDetail,
  DesignerDocumentLeaseCredential,
} from "@workspace/agent-contracts"
import { AgentBridgeProvider } from "@/agent/AgentBridgeProvider"
import { AccountMenu } from "@/auth/AccountMenu"
import { useAuthenticatedUser } from "@/auth/AuthenticatedUserContext"
import { EditorApp } from "@/editor/EditorApp"
import { CanvasSkeleton } from "@/editor/canvas/EditorCanvas"
import { createAppEditor, setEditorDocumentTitle } from "@/editor/create-editor"
import {
  IndexedDbDocumentStore,
  isStoredDocument,
} from "@/editor/persistence/document-store"
import { decodeNativeDocumentSnapshot } from "@/editor/persistence/native-snapshot"
import { DocumentPersistenceProvider } from "@/editor/persistence/PersistenceContext"

import {
  acquireCloudDocumentLease,
  CloudDocumentError,
  createCloudDocument,
  getCloudDocument,
  heartbeatCloudDocumentLease,
  loadCloudDocumentSnapshot,
  releaseCloudDocumentLease,
  saveCloudDocumentSnapshot,
  updateCloudDocument,
} from "./document-client"
import { useCloudDocumentPersistence } from "./use-cloud-document-persistence"

const LEASE_HEARTBEAT_MS = 15_000

type ReadyState = {
  document: DesignerDocumentDetail
  editor: Editor
  hasPendingRecovery: boolean
  initialCodec: DesignerDocumentCodec | null
  previewVersionId: string | null
}

async function createEditorSession(
  documentId: string,
  ownerId: string,
  previewVersionId: string | null
): Promise<ReadyState> {
  const document = await getCloudDocument(documentId)
  if (!previewVersionId) {
    const store = new IndexedDbDocumentStore()
    const [local, jobs] = await Promise.all([
      store.loadCloudMirror(documentId).catch(() => null),
      store.listCloudSaveJobs(ownerId, documentId).catch(() => []),
    ])
    const newestJob = jobs.at(-1)
    if (newestJob) {
      try {
        const native = await decodeNativeDocumentSnapshot(newestJob.data)
        return {
          document: {
            ...document,
            title: native.editorState.documentTitle,
          },
          hasPendingRecovery: true,
          initialCodec: newestJob.codec,
          previewVersionId: null,
          editor: createAppEditor(native.graph, native.editorState),
        }
      } catch {
        // Fall back to the mirror, then to the verified cloud revision.
      }
    }
    if (
      isStoredDocument(local) &&
      local.codec === "open-pencil-native-v1" &&
      local.cloudSync?.ownerId === ownerId &&
      local.cloudSync.documentId === documentId &&
      local.cloudSync.state === "pending"
    ) {
      try {
        const native = await decodeNativeDocumentSnapshot(local.data)
        await store.saveCloudSaveJob({
          baseRevision: local.cloudSync.baseRevision,
          clientSaveId: local.cloudSync.clientSaveId,
          codec: local.codec,
          data: local.data,
          documentId,
          key: `${ownerId}\u0000${documentId}\u0000${local.cloudSync.clientSaveId}`,
          ownerId,
          savedAt: local.savedAt,
          sha256: local.cloudSync.sha256,
          source: local.cloudSync.source,
          started: true,
        })
        return {
          document: { ...document, title: local.title },
          hasPendingRecovery: true,
          initialCodec: local.codec,
          previewVersionId: null,
          editor: createAppEditor(native.graph, {
            activePageId: local.activePageId,
            activePageIndex: local.activePageIndex,
            documentTitle: local.title,
            viewport: local.viewport,
          }),
        }
      } catch {
        // The verified cloud revision remains the fallback for a damaged mirror.
      }
    }
  }
  const snapshot = await loadCloudDocumentSnapshot(
    document,
    previewVersionId ?? undefined
  )
  if (!snapshot) {
    const editor = createAppEditor()
    editor.state.documentName = document.title
    return {
      document,
      editor,
      hasPendingRecovery: false,
      initialCodec: null,
      previewVersionId,
    }
  }
  const native =
    snapshot.codec === "open-pencil-native-v1"
      ? await decodeNativeDocumentSnapshot(snapshot.data)
      : null
  const graph = native
    ? native.graph
    : await parseFigFile(snapshot.data.slice().buffer, { populate: "all" })
  return {
    document: native
      ? { ...document, title: native.editorState.documentTitle }
      : document,
    hasPendingRecovery: false,
    initialCodec: snapshot.codec,
    previewVersionId,
    editor: createAppEditor(graph, {
      activePageId:
        native?.editorState.activePageId ?? document.viewState.activePageId,
      activePageIndex:
        native?.editorState.activePageIndex ??
        document.viewState.activePageIndex,
      documentTitle: native?.editorState.documentTitle ?? document.title,
      viewport: native?.editorState.viewport ?? {
        panX: document.viewState.panX,
        panY: document.viewState.panY,
        zoom: document.viewState.zoom,
      },
    }),
  }
}

function ReadyEditor({ initial }: { initial: ReadyState }) {
  const user = useAuthenticatedUser()
  const router = useRouter()
  const clientId = useMemo(() => crypto.randomUUID(), [])
  const [document, setDocument] = useState(initial.document)
  const [title, setTitle] = useState(initial.document.title)
  const [credential, setCredential] =
    useState<DesignerDocumentLeaseCredential | null>(null)
  const [leasePending, setLeasePending] = useState(!initial.previewVersionId)
  const [leaseConflict, setLeaseConflict] = useState(false)
  const [revisionConflict, setRevisionConflict] = useState(false)
  const [recoveryPending, setRecoveryPending] = useState(false)
  const [recoveryError, setRecoveryError] = useState<string | null>(null)
  const [legacyNotice, setLegacyNotice] = useState(
    initial.initialCodec === "open-pencil-fig"
  )

  useEffect(() => {
    if (initial.previewVersionId) return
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
  }, [clientId, document.id, initial.previewVersionId])

  const persistence = useCloudDocumentPersistence({
    credential,
    documentId: document.id,
    documentTitle: title,
    editor: initial.editor,
    initialCodec: initial.initialCodec,
    initialLastSavedAt: document.currentVersionId
      ? Date.parse(document.updatedAt)
      : null,
    initialRevision: document.revision,
    onConflict: () => setRevisionConflict(true),
    onLeaseLost: () => {
      setCredential(null)
      setLeaseConflict(true)
    },
    ownerId: user.id,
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

  const loadRecovery = useCallback(async () => {
    const store = new IndexedDbDocumentStore()
    const jobs = await store.listCloudSaveJobs(user.id, document.id)
    const newestJob = jobs.at(-1)
    if (newestJob) {
      const native = await decodeNativeDocumentSnapshot(newestJob.data)
      return {
        codec: newestJob.codec,
        data: newestJob.data,
        title: native.editorState.documentTitle,
      }
    }
    const value = await store.loadCloudMirror(document.id)
    if (
      !isStoredDocument(value) ||
      value.codec !== "open-pencil-native-v1" ||
      value.cloudSync?.ownerId !== user.id ||
      value.cloudSync.state !== "pending"
    ) {
      throw new Error("No local recovery checkpoint is available.")
    }
    return { codec: value.codec, data: value.data, title: value.title }
  }, [document.id, user.id])

  const downloadRecovery = useCallback(async () => {
    setRecoveryError(null)
    try {
      const recovery = await loadRecovery()
      const url = URL.createObjectURL(
        new Blob([recovery.data.slice().buffer], {
          type: "application/vnd.sarvakrit.designer+opds",
        })
      )
      const anchor = window.document.createElement("a")
      anchor.href = url
      anchor.download = `${recovery.title || "designer-recovery"}.opd`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (reason) {
      setRecoveryError(
        reason instanceof Error ? reason.message : "Recovery download failed"
      )
    }
  }, [loadRecovery])

  const saveRecoveryAsCopy = useCallback(async () => {
    setRecoveryPending(true)
    setRecoveryError(null)
    try {
      await persistence.flush()
      const recovery = await loadRecovery()
      const copy = await createCloudDocument({
        title: `${recovery.title || title} (recovered)`,
      })
      const lease = await acquireCloudDocumentLease(
        copy.id,
        crypto.randomUUID(),
        "takeover"
      )
      try {
        await saveCloudDocumentSnapshot({
          baseRevision: copy.revision,
          clientSaveId: crypto.randomUUID(),
          codec: recovery.codec,
          credential: lease,
          data: recovery.data,
          documentId: copy.id,
          source: "autosave",
        })
      } finally {
        await releaseCloudDocumentLease(copy.id, lease).catch(() => undefined)
      }
      router.push(`/design/${copy.id}`)
    } catch (reason) {
      setRecoveryError(
        reason instanceof Error
          ? reason.message
          : "Unable to save the recovery as a new design"
      )
    } finally {
      setRecoveryPending(false)
    }
  }, [loadRecovery, persistence, router, title])

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("test")) {
      return undefined
    }
    window.openPencilReactPhase1 = { editor: initial.editor }
    return () => {
      delete window.openPencilReactPhase1
    }
  }, [initial.editor])

  const pendingRecoveryResolved =
    !initial.hasPendingRecovery ||
    (persistence.saveState !== "read-only" &&
      persistence.saveState !== "saving-local" &&
      persistence.saveState !== "saving-cloud")
  const editable =
    !initial.previewVersionId &&
    pendingRecoveryResolved &&
    Boolean(credential) &&
    !leaseConflict &&
    !revisionConflict
  const editor = (
    <DocumentPersistenceProvider
      value={{
        ...persistence,
        credential,
        documentId: document.id,
      }}
    >
      <OpenPencilProvider editor={initial.editor}>
        <EditorApp
          documentTitle={title}
          editor={initial.editor}
          onDocumentTitleCommit={commitTitle}
          readOnly={!editable}
        />
        <AccountMenu />
      </OpenPencilProvider>
    </DocumentPersistenceProvider>
  )

  return (
    <>
      {editable && credential ? (
        <AgentBridgeProvider
          documentId={document.id}
          editor={initial.editor}
          leaseCredential={credential}
          roomId={document.roomId}
          roomIsEphemeral={false}
          title={title}
        >
          {editor}
        </AgentBridgeProvider>
      ) : (
        editor
      )}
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
      {revisionConflict && (
        <div
          aria-labelledby="revision-conflict-title"
          aria-modal="true"
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
        >
          <div className="w-full max-w-lg rounded-2xl border border-amber-400/20 bg-zinc-950 p-6 text-zinc-100 shadow-2xl">
            <h2 className="text-lg font-semibold" id="revision-conflict-title">
              This design changed in the cloud
            </h2>
            <p className="mt-2 text-sm text-zinc-300">
              Your local checkpoint was preserved and will not overwrite the
              newer cloud version. Choose how you want to recover it.
            </p>
            {recoveryError && (
              <p className="mt-3 text-sm text-red-300">{recoveryError}</p>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                className="rounded-lg px-3 py-2 text-sm text-zinc-300 hover:bg-white/10 hover:text-white"
                onClick={() => void downloadRecovery()}
                type="button"
              >
                Download recovery
              </button>
              <button
                className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-50"
                disabled={recoveryPending}
                onClick={() => void saveRecoveryAsCopy()}
                type="button"
              >
                {recoveryPending ? "Saving copy…" : "Save local as new design"}
              </button>
              <button
                className="rounded-lg bg-amber-300 px-3 py-2 text-sm font-semibold text-black"
                onClick={() => window.location.reload()}
                type="button"
              >
                Reload remote
              </button>
            </div>
          </div>
        </div>
      )}
      {initial.previewVersionId && (
        <div className="fixed inset-x-0 bottom-6 z-40 mx-auto flex w-fit items-center gap-3 rounded-2xl border border-sky-400/20 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 shadow-xl">
          <span>Viewing a read-only historical version.</span>
          <Link
            className="rounded-lg bg-sky-300 px-3 py-1.5 font-semibold text-black"
            href={`/design/${document.id}`}
          >
            Back to current
          </Link>
        </div>
      )}
      {legacyNotice && !initial.previewVersionId && (
        <div className="fixed top-20 left-1/2 z-40 flex max-w-xl -translate-x-1/2 items-start gap-3 rounded-2xl border border-sky-400/20 bg-zinc-950 px-4 py-3 text-sm text-zinc-100 shadow-xl">
          <p>
            This legacy .fig revision is being migrated to lossless native
            storage. Migration prevents future loss, but properties already
            missing from the old snapshot cannot be reconstructed.
          </p>
          <button
            aria-label="Dismiss migration notice"
            className="shrink-0 text-zinc-400 hover:text-white"
            onClick={() => setLegacyNotice(false)}
            type="button"
          >
            ×
          </button>
        </div>
      )}
    </>
  )
}

export function CloudDesignerApp({
  documentId,
  previewVersionId,
}: {
  documentId: string
  previewVersionId: string | null
}) {
  const user = useAuthenticatedUser()
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "ready"; value: ReadyState }
    | { error: string; kind: "error" }
  >({ kind: "loading" })

  useEffect(() => {
    fontManager.setDownloadedFontCache(null)
    let active = true
    void createEditorSession(documentId, user.id, previewVersionId)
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
  }, [documentId, previewVersionId, user.id])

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
  return <ReadyEditor initial={state.value} />
}
