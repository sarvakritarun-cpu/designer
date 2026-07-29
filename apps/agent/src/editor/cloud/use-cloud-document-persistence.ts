"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { exportFigFile } from "@open-pencil/core/io/formats/fig"
import { sanitizeUnsupportedAgentFonts } from "@workspace/open-pencil-react"

import type {
  DesignerDocumentLeaseCredential,
  DesignerDocumentViewState,
} from "@workspace/agent-contracts"
import type { Editor } from "@workspace/open-pencil-react"
import { IndexedDbDocumentStore } from "@/editor/persistence/document-store"

import {
  CloudDocumentError,
  saveCloudDocumentSnapshot,
  updateCloudDocument,
} from "./document-client"

const SAVE_DEBOUNCE_MS = 1_500
const SAVE_MAX_WAIT_MS = 5_000
const SAVE_MIN_INTERVAL_MS = 3_000
const VIEW_STATE_DEBOUNCE_MS = 5_000
const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 16_000] as const

export type CloudSaveState =
  "saved" | "saving" | "offline" | "error" | "lease-lost"

function currentViewState(editor: Editor): DesignerDocumentViewState {
  return {
    activePageId: editor.state.currentPageId,
    activePageIndex: Math.max(
      0,
      editor.graph
        .getPages()
        .findIndex((page) => page.id === editor.state.currentPageId)
    ),
    panX: editor.state.panX,
    panY: editor.state.panY,
    zoom: editor.state.zoom,
  }
}

export function useCloudDocumentPersistence(input: {
  credential: DesignerDocumentLeaseCredential | null
  documentId: string
  documentTitle: string
  dualWriteLegacy: boolean
  editor: Editor
  initialRevision: number
  onLeaseLost(): void
  roomId: string
}) {
  const [saveState, setSaveState] = useState<CloudSaveState>(
    input.credential ? "saved" : "lease-lost"
  )
  const revisionRef = useRef(input.initialRevision)
  const changeRef = useRef(0)
  const savedChangeRef = useRef(0)
  const dirtyRef = useRef(false)
  const saveFailedRef = useRef(false)
  const inFlightRef = useRef<Promise<void> | null>(null)
  const enabledRef = useRef(true)
  const lastSaveAtRef = useRef(0)
  const retryCountRef = useRef(0)
  const debounceTimerRef = useRef<number | null>(null)
  const maxWaitTimerRef = useRef<number | null>(null)
  const retryTimerRef = useRef<number | null>(null)
  const viewTimerRef = useRef<number | null>(null)
  const legacyStoreRef = useRef<IndexedDbDocumentStore | null>(null)
  const flushRef = useRef<() => Promise<void>>(async () => undefined)

  const clearSaveTimers = useCallback(() => {
    for (const timer of [debounceTimerRef, maxWaitTimerRef, retryTimerRef]) {
      if (timer.current !== null) {
        window.clearTimeout(timer.current)
        timer.current = null
      }
    }
  }, [])

  const loseLease = useCallback(() => {
    enabledRef.current = false
    clearSaveTimers()
    setSaveState("lease-lost")
    input.onLeaseLost()
  }, [clearSaveTimers, input])

  const flush = useCallback(async () => {
    clearSaveTimers()
    const credential = input.credential
    if (!enabledRef.current || !credential || !dirtyRef.current) return
    if (!navigator.onLine) {
      setSaveState("offline")
      return
    }
    if (inFlightRef.current) {
      await inFlightRef.current
      if (dirtyRef.current && enabledRef.current && !saveFailedRef.current) {
        await flushRef.current()
      }
      return
    }

    const wait = SAVE_MIN_INTERVAL_MS - (Date.now() - lastSaveAtRef.current)
    if (wait > 0) {
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null
        void flushRef.current()
      }, wait)
      return
    }

    const targetChange = changeRef.current
    const save = (async () => {
      setSaveState("saving")
      try {
        if (sanitizeUnsupportedAgentFonts(input.editor.graph) > 0) {
          input.editor.requestRender()
        }
        const data = await exportFigFile(input.editor.graph)
        if (!enabledRef.current) return
        if (input.dualWriteLegacy) {
          try {
            legacyStoreRef.current ??= new IndexedDbDocumentStore()
            const viewState = currentViewState(input.editor)
            await Promise.all([
              legacyStoreRef.current.setBridgeRoomId(input.roomId),
              legacyStoreRef.current.saveCloudMirror(
                input.documentId,
                input.roomId,
                {
                  activePageId: viewState.activePageId,
                  activePageIndex: viewState.activePageIndex,
                  codec: "open-pencil-fig",
                  data,
                  savedAt: Date.now(),
                  schemaVersion: 1,
                  title: input.documentTitle,
                  viewport: {
                    panX: viewState.panX,
                    panY: viewState.panY,
                    zoom: viewState.zoom,
                  },
                }
              ),
            ])
          } catch {
            console.warn(
              JSON.stringify({
                event: "document.dual_write.local_failed",
                resultClass: "indexeddb_error",
              })
            )
          }
        }
        const result = await saveCloudDocumentSnapshot({
          baseRevision: revisionRef.current,
          clientSaveId: crypto.randomUUID(),
          credential,
          data,
          documentId: input.documentId,
        })
        revisionRef.current = result.revision
        lastSaveAtRef.current = Date.now()
        retryCountRef.current = 0
        saveFailedRef.current = false
        savedChangeRef.current = targetChange
        dirtyRef.current = changeRef.current !== targetChange
        setSaveState(dirtyRef.current ? "saving" : "saved")
      } catch (error) {
        dirtyRef.current = true
        saveFailedRef.current = true
        if (
          error instanceof CloudDocumentError &&
          (error.code === "LEASE_LOST" || error.code === "REVISION_CONFLICT")
        ) {
          loseLease()
          return
        }
        if (!navigator.onLine) {
          setSaveState("offline")
          return
        }
        setSaveState("error")
        const retryIndex = Math.min(
          retryCountRef.current,
          RETRY_DELAYS_MS.length - 1
        )
        retryCountRef.current += 1
        retryTimerRef.current = window.setTimeout(() => {
          retryTimerRef.current = null
          saveFailedRef.current = false
          void flushRef.current()
        }, RETRY_DELAYS_MS[retryIndex])
      }
    })().finally(() => {
      inFlightRef.current = null
    })
    inFlightRef.current = save
    await save
    if (
      enabledRef.current &&
      dirtyRef.current &&
      savedChangeRef.current < changeRef.current &&
      !saveFailedRef.current
    ) {
      await flushRef.current()
    }
  }, [clearSaveTimers, input, loseLease])

  useEffect(() => {
    flushRef.current = flush
  }, [flush])

  const markDirty = useCallback(() => {
    if (!enabledRef.current || !input.credential) return
    changeRef.current += 1
    dirtyRef.current = true
    saveFailedRef.current = false
    retryCountRef.current = 0
    setSaveState(navigator.onLine ? "saving" : "offline")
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
    }, SAVE_DEBOUNCE_MS)
    maxWaitTimerRef.current ??= window.setTimeout(() => {
      maxWaitTimerRef.current = null
      void flushRef.current()
    }, SAVE_MAX_WAIT_MS)
  }, [input.credential])

  const scheduleViewState = useCallback(() => {
    if (viewTimerRef.current !== null) {
      window.clearTimeout(viewTimerRef.current)
    }
    viewTimerRef.current = window.setTimeout(() => {
      viewTimerRef.current = null
      void updateCloudDocument(input.documentId, {
        viewState: currentViewState(input.editor),
      }).catch(() => undefined)
    }, VIEW_STATE_DEBOUNCE_MS)
  }, [input.documentId, input.editor])

  useEffect(() => {
    const stops = [
      input.editor.onEditorEvent("render:requested", markDirty),
      input.editor.onEditorEvent("page:changed", scheduleViewState),
      input.editor.onEditorEvent("viewport:changed", scheduleViewState),
    ]
    return () => {
      for (const stop of stops) stop()
    }
  }, [input.editor, markDirty, scheduleViewState])

  useEffect(() => {
    const online = () => {
      if (dirtyRef.current) void flushRef.current()
    }
    const offline = () => {
      if (dirtyRef.current) setSaveState("offline")
    }
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current && !inFlightRef.current) return
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("online", online)
    window.addEventListener("offline", offline)
    window.addEventListener("beforeunload", beforeUnload)
    return () => {
      window.removeEventListener("online", online)
      window.removeEventListener("offline", offline)
      window.removeEventListener("beforeunload", beforeUnload)
    }
  }, [])

  useEffect(() => {
    enabledRef.current = Boolean(input.credential)
    if (input.credential && !dirtyRef.current) {
      setSaveState("saved")
    }
    return () => {
      enabledRef.current = false
      clearSaveTimers()
      if (viewTimerRef.current !== null) {
        window.clearTimeout(viewTimerRef.current)
      }
    }
  }, [clearSaveTimers, input.credential])

  return { markDirty, revisionRef, saveState }
}
