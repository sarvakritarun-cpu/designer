import { useCallback, useEffect, useRef } from "react"

import type { Editor } from "@workspace/open-pencil-react"

import { LEGACY_TITLE_STORAGE_KEY } from "./bootstrap"
import type { DocumentStore, StoredDocumentV2 } from "./document-store"
import {
  captureNativeDocumentSnapshot,
  encodeNativeDocumentSnapshot,
} from "./native-snapshot"

const SCENE_SAVE_DELAY_MS = 100
const VIEWPORT_SAVE_DELAY_MS = 500
const SAVE_MAX_WAIT_MS = 1_500
const SAVE_RETRY_DELAY_MS = 1_000
const SAVE_MAX_AUTOMATIC_RETRIES = 3

export interface DocumentPersistence {
  markDirty(): void
}

interface UseDocumentPersistenceOptions {
  editor: Editor
  store: DocumentStore | null
  initialDirty: boolean
  preservePrevious: boolean
}

function asError(error: unknown) {
  return error instanceof Error ? error : new Error("Unable to autosave design")
}

export function useDocumentPersistence({
  editor,
  store,
  initialDirty,
  preservePrevious,
}: UseDocumentPersistenceOptions): DocumentPersistence {
  const revisionRef = useRef(initialDirty ? 1 : 0)
  const savedRevisionRef = useRef(0)
  const dirtyRef = useRef(initialDirty)
  const enabledRef = useRef(true)
  const saveFailedRef = useRef(false)
  const consecutiveFailuresRef = useRef(0)
  const inFlightRef = useRef<Promise<void> | null>(null)
  const debounceTimerRef = useRef<number | null>(null)
  const maxWaitTimerRef = useRef<number | null>(null)
  const retryTimerRef = useRef<number | null>(null)
  const preservePreviousRef = useRef(preservePrevious)
  const flushRef = useRef<() => Promise<void>>(async () => undefined)

  const clearTimers = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
    if (maxWaitTimerRef.current !== null) {
      window.clearTimeout(maxWaitTimerRef.current)
      maxWaitTimerRef.current = null
    }
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
  }, [])

  const flush = useCallback(async (): Promise<void> => {
    clearTimers()
    if (!store || !enabledRef.current) return

    if (inFlightRef.current) {
      await inFlightRef.current
      if (enabledRef.current && dirtyRef.current && !saveFailedRef.current) {
        await flushRef.current()
      }
      return
    }
    if (!dirtyRef.current) return

    const save = (async () => {
      const targetRevision = revisionRef.current

      try {
        const data = await encodeNativeDocumentSnapshot(
          captureNativeDocumentSnapshot(editor.graph, {
            activePageId: editor.state.currentPageId,
            activePageIndex: Math.max(
              0,
              editor.graph
                .getPages()
                .findIndex((page) => page.id === editor.state.currentPageId)
            ),
            documentTitle: editor.state.documentName,
            viewport: {
              panX: editor.state.panX,
              panY: editor.state.panY,
              zoom: editor.state.zoom,
            },
          })
        )
        if (!enabledRef.current) return

        const document: Omit<StoredDocumentV2, "slot"> = {
          schemaVersion: 2,
          codec: "open-pencil-native-v1",
          savedAt: Date.now(),
          title: editor.state.documentName,
          activePageId: editor.state.currentPageId,
          activePageIndex: Math.max(
            0,
            editor.graph
              .getPages()
              .findIndex((page) => page.id === editor.state.currentPageId)
          ),
          viewport: {
            panX: editor.state.panX,
            panY: editor.state.panY,
            zoom: editor.state.zoom,
          },
          data,
        }
        await store.save(document, {
          preservePrevious: preservePreviousRef.current,
        })
        preservePreviousRef.current = false
        saveFailedRef.current = false
        consecutiveFailuresRef.current = 0
        savedRevisionRef.current = targetRevision
        const fullySaved = revisionRef.current === targetRevision
        dirtyRef.current = !fullySaved
        localStorage.removeItem(LEGACY_TITLE_STORAGE_KEY)
        void navigator.storage?.persist?.().catch(() => false)
      } catch (saveError) {
        dirtyRef.current = true
        saveFailedRef.current = true
        consecutiveFailuresRef.current += 1
        console.error("Design autosave failed", asError(saveError))

        if (
          enabledRef.current &&
          consecutiveFailuresRef.current <= SAVE_MAX_AUTOMATIC_RETRIES
        ) {
          retryTimerRef.current = window.setTimeout(() => {
            retryTimerRef.current = null
            saveFailedRef.current = false
            void flushRef.current()
          }, SAVE_RETRY_DELAY_MS * consecutiveFailuresRef.current)
        }
      }
    })().finally(() => {
      inFlightRef.current = null
    })

    inFlightRef.current = save
    await save

    if (
      enabledRef.current &&
      dirtyRef.current &&
      savedRevisionRef.current < revisionRef.current &&
      !saveFailedRef.current
    ) {
      await flushRef.current()
    }
  }, [clearTimers, editor, store])

  useEffect(() => {
    flushRef.current = flush
  }, [flush])

  const scheduleDirty = useCallback(
    (delayMs: number) => {
      revisionRef.current += 1
      dirtyRef.current = true
      saveFailedRef.current = false
      consecutiveFailuresRef.current = 0
      if (!store) return

      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current)
        retryTimerRef.current = null
      }
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current)
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null
        void flushRef.current()
      }, delayMs)
      maxWaitTimerRef.current ??= window.setTimeout(() => {
        maxWaitTimerRef.current = null
        void flushRef.current()
      }, SAVE_MAX_WAIT_MS)
    },
    [store]
  )

  const markDirty = useCallback(() => {
    scheduleDirty(SCENE_SAVE_DELAY_MS)
  }, [scheduleDirty])

  const markViewportDirty = useCallback(() => {
    scheduleDirty(VIEWPORT_SAVE_DELAY_MS)
  }, [scheduleDirty])

  useEffect(() => {
    const stops = [
      editor.onEditorEvent("node:created", markDirty),
      editor.onEditorEvent("node:updated", markDirty),
      editor.onEditorEvent("node:deleted", markDirty),
      editor.onEditorEvent("node:reparented", markDirty),
      editor.onEditorEvent("node:reordered", markDirty),
      editor.onEditorEvent("viewport:changed", markViewportDirty),
      editor.onEditorEvent("page:changed", markDirty),
    ]
    return () => {
      for (const stop of stops) stop()
    }
  }, [editor, markDirty, markViewportDirty])

  useEffect(() => {
    if (!initialDirty || !store) return
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null
      void flushRef.current()
    }, SCENE_SAVE_DELAY_MS)
    maxWaitTimerRef.current = window.setTimeout(() => {
      maxWaitTimerRef.current = null
      void flushRef.current()
    }, SAVE_MAX_WAIT_MS)
  }, [initialDirty, store])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") void flushRef.current()
    }
    const handlePageHide = () => void flushRef.current()
    const handleFreeze = () => void flushRef.current()
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current && !inFlightRef.current) return
      void flushRef.current()
      event.preventDefault()
      event.returnValue = ""
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)
    document.addEventListener("freeze", handleFreeze)
    window.addEventListener("pagehide", handlePageHide)
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      document.removeEventListener("freeze", handleFreeze)
      window.removeEventListener("pagehide", handlePageHide)
      window.removeEventListener("beforeunload", handleBeforeUnload)
    }
  }, [])

  useEffect(() => {
    enabledRef.current = true
    return () => {
      enabledRef.current = false
      clearTimers()
    }
  }, [clearTimers])

  return { markDirty }
}
