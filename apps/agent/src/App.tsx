import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react"
import { fontManager } from "@open-pencil/core/text"

import { OpenPencilProvider, type Editor } from "@workspace/open-pencil-react"
import { EditorApp } from "@/editor/EditorApp"
import { CanvasSkeleton } from "@/editor/canvas/EditorCanvas"
import { setEditorDocumentTitle } from "@/editor/create-editor"
import {
  createEmptyStoredSession,
  createUnsavedSession,
  loadDocumentSession,
  recoveryBytes,
  restorePreviousSession,
  type DocumentRecovery,
  type ReadyDocumentSession,
} from "@/editor/persistence/bootstrap"
import {
  acquireDocumentLock,
  type DocumentLock,
} from "@/editor/persistence/document-lock"
import {
  IndexedDbDocumentStore,
  isStoredDocument,
} from "@/editor/persistence/document-store"
import {
  LockedScreen,
  RecoveryScreen,
  StorageUnavailableScreen,
} from "@/editor/persistence/StartupScreen"
import { useDocumentPersistence } from "@/editor/persistence/use-document-persistence"
import { ACCOUNTS_AND_AI_ENABLED } from "@/lib/features"

const AccountFeatures = lazy(() =>
  import("@/AccountFeatures").then((mod) => ({ default: mod.AccountFeatures }))
)

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

type AppState =
  | { kind: "loading" }
  | { kind: "locked" }
  | { kind: "ready"; session: ReadyDocumentSession }
  | {
      kind: "recovery"
      recovery: DocumentRecovery
      store: IndexedDbDocumentStore
    }
  | {
      kind: "storage-unavailable"
      error: Error
      lock: DocumentLock
    }

function LoadingScreen() {
  return (
    <main className="relative h-dvh w-dvw overflow-hidden bg-background text-foreground">
      <CanvasSkeleton />
    </main>
  )
}

function EditorSession({ session }: { session: ReadyDocumentSession }) {
  const [title, setTitle] = useState(session.title)
  const { markDirty } = useDocumentPersistence({
    editor: session.editor,
    store: session.store,
    initialDirty: session.initialDirty,
    preservePrevious: session.preservePrevious,
  })

  const handleDocumentTitleCommit = useCallback(
    (nextTitle: string) => {
      setEditorDocumentTitle(session.editor, nextTitle)
      setTitle(nextTitle)
      markDirty()
    },
    [markDirty, session.editor]
  )

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("test")) {
      return undefined
    }

    window.openPencilReactPhase1 = { editor: session.editor }
    return () => {
      delete window.openPencilReactPhase1
    }
  }, [session.editor])

  const editorApp = (
    <EditorApp
      documentTitle={title}
      editor={session.editor}
      onDocumentTitleCommit={handleDocumentTitleCommit}
    />
  )

  return (
    <OpenPencilProvider editor={session.editor}>
      {ACCOUNTS_AND_AI_ENABLED ? (
        <Suspense fallback={<LoadingScreen />}>
          <AccountFeatures
            editor={session.editor}
            roomId={session.roomId}
            roomIsEphemeral={session.roomIsEphemeral}
          >
            {editorApp}
          </AccountFeatures>
        </Suspense>
      ) : (
        editorApp
      )}
    </OpenPencilProvider>
  )
}

function downloadRecoveryData(
  data: Uint8Array,
  codec: "open-pencil-fig" | "open-pencil-native-v1"
) {
  const bytes = data.slice().buffer
  const url = URL.createObjectURL(
    new Blob([bytes], {
      type:
        codec === "open-pencil-native-v1"
          ? "application/vnd.sarvakrit.designer+opds"
          : "application/octet-stream",
    })
  )
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = `designer-recovery-${new Date().toISOString()}.${
    codec === "open-pencil-native-v1" ? "opd" : "fig"
  }`
  anchor.click()
  URL.revokeObjectURL(url)
}

function asError(error: unknown) {
  return error instanceof Error ? error : new Error("Local storage failed")
}

export function App() {
  const [state, setState] = useState<AppState>({ kind: "loading" })
  const startedRef = useRef(false)
  const lockRef = useRef<DocumentLock | null>(null)
  const lockLostStopRef = useRef<(() => void) | null>(null)

  const bindLock = useCallback((lock: DocumentLock) => {
    lockLostStopRef.current?.()
    lockRef.current = lock
    lockLostStopRef.current = lock.onLost(() => {
      lockRef.current = null
      setState({ kind: "locked" })
    })
  }, [])

  const loadWithLock = useCallback(async (lock: DocumentLock) => {
    const store = new IndexedDbDocumentStore()
    fontManager.setDownloadedFontCache(store)
    try {
      const result = await loadDocumentSession(store)
      if (result.kind === "ready") {
        setState({ kind: "ready", session: result.session })
      } else {
        setState({ kind: "recovery", recovery: result.recovery, store })
      }
    } catch (error) {
      setState({ kind: "storage-unavailable", error: asError(error), lock })
    }
  }, [])

  const acquireAndLoad = useCallback(async () => {
    setState({ kind: "loading" })
    const lock = await acquireDocumentLock()
    if (!lock) {
      setState({ kind: "locked" })
      return
    }
    bindLock(lock)
    await loadWithLock(lock)
  }, [bindLock, loadWithLock])

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    void acquireAndLoad()
  }, [acquireAndLoad])

  if (state.kind === "loading") {
    return <LoadingScreen />
  }
  if (state.kind === "locked") {
    return <LockedScreen onRetry={() => void acquireAndLoad()} />
  }
  if (state.kind === "storage-unavailable") {
    return (
      <StorageUnavailableScreen
        error={state.error}
        onContinue={() => {
          fontManager.setDownloadedFontCache(null)
          state.lock.release()
          lockRef.current = null
          setState({ kind: "ready", session: createUnsavedSession() })
        }}
        onRetry={() => void loadWithLock(state.lock)}
      />
    )
  }
  if (state.kind === "recovery") {
    const bytes = recoveryBytes(state.recovery.current)
    const codec = isStoredDocument(state.recovery.current)
      ? state.recovery.current.codec
      : "open-pencil-fig"
    return (
      <RecoveryScreen
        canDownload={bytes !== null}
        canRestorePrevious={state.recovery.previous !== null}
        error={state.recovery.reason}
        onDownload={() => {
          if (bytes) downloadRecoveryData(bytes, codec)
        }}
        onRestorePrevious={() => {
          if (!state.recovery.previous) return
          setState({
            kind: "ready",
            session: restorePreviousSession(
              state.recovery.previous,
              state.store,
              state.recovery.roomId
            ),
          })
        }}
        onRetry={() => {
          const lock = lockRef.current
          if (lock) void loadWithLock(lock)
        }}
        onStartNew={() => {
          const confirmed = window.confirm(
            "Start a new design? This permanently deletes the current local design and its backup."
          )
          if (!confirmed) return
          void state.store
            .clear()
            .then(() => state.store.getOrCreateBridgeRoomId())
            .then((roomId) => {
              setState({
                kind: "ready",
                session: createEmptyStoredSession(state.store, roomId),
              })
            })
            .catch((error) => {
              setState({
                kind: "recovery",
                recovery: { ...state.recovery, reason: asError(error) },
                store: state.store,
              })
            })
        }}
      />
    )
  }

  return <EditorSession session={state.session} />
}
