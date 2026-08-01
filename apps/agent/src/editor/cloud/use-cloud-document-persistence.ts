"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import type {
  DesignerDocumentCodec,
  DesignerDocumentLeaseCredential,
  DesignerDocumentViewState,
} from "@workspace/agent-contracts"
import type { Editor } from "@workspace/open-pencil-react"
import {
  IndexedDbDocumentStore,
  type StoredCloudSaveJobV1,
  type StoredDocumentV2,
} from "@/editor/persistence/document-store"
import {
  captureNativeDocumentSnapshot,
  encodeNativeDocumentSnapshot,
} from "@/editor/persistence/native-snapshot"

import {
  CloudDocumentError,
  saveCloudDocumentSnapshot,
  sha256Hex,
  updateCloudDocument,
} from "./document-client"

const LOCAL_SAVE_DEBOUNCE_MS = 100
const CLOUD_SAVE_DEBOUNCE_MS = 1_500
const CLOUD_SAVE_MAX_WAIT_MS = 5_000
const CLOUD_SAVE_MIN_INTERVAL_MS = 3_000
const VIEW_STATE_DEBOUNCE_MS = 5_000
const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 16_000] as const

export type CloudSaveState =
  | "saved"
  | "saving-local"
  | "saving-cloud"
  | "offline"
  | "error"
  | "conflict"
  | "read-only"

export type CloudPersistenceController = {
  flush(options?: { requireCloud?: boolean }): Promise<boolean>
  hasUnsyncedChanges: boolean
  lastSavedAt: number | null
  retry(): void
  revisionRef: React.RefObject<number>
  saveState: CloudSaveState
}

type RuntimeSaveJob = StoredCloudSaveJobV1 & { change: number }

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

function cloudJobKey(
  ownerId: string,
  documentId: string,
  clientSaveId: string
) {
  return `${ownerId}\u0000${documentId}\u0000${clientSaveId}`
}

export function useCloudDocumentPersistence(input: {
  credential: DesignerDocumentLeaseCredential | null
  documentId: string
  documentTitle: string
  editor: Editor
  initialCodec: DesignerDocumentCodec | null
  initialLastSavedAt?: number | null
  initialRevision: number
  onConflict(): void
  onLeaseLost(): void
  ownerId: string
  roomId: string
}): CloudPersistenceController {
  const [saveState, setSaveState] = useState<CloudSaveState>(
    input.credential ? "saved" : "read-only"
  )
  const [hasUnsyncedChanges, setHasUnsyncedChanges] = useState(false)
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(
    input.initialLastSavedAt ?? null
  )
  const revisionRef = useRef(input.initialRevision)
  const changeRef = useRef(0)
  const localSavedChangeRef = useRef(0)
  const localDirtyRef = useRef(false)
  const enabledRef = useRef(true)
  const mountedRef = useRef(true)
  const credentialRef = useRef(input.credential)
  const migrationRef = useRef(input.initialCodec === "open-pencil-fig")
  const previousTitleRef = useRef(input.documentTitle)
  const lastUploadAtRef = useRef(0)
  const retryCountRef = useRef(0)
  const localInFlightRef = useRef<Promise<void> | null>(null)
  const cloudInFlightRef = useRef<Promise<boolean> | null>(null)
  const queuedJobsRef = useRef<RuntimeSaveJob[]>([])
  const localTimerRef = useRef<number | null>(null)
  const cloudTimerRef = useRef<number | null>(null)
  const maxWaitTimerRef = useRef<number | null>(null)
  const retryTimerRef = useRef<number | null>(null)
  const viewTimerRef = useRef<number | null>(null)
  const storeRef = useRef<IndexedDbDocumentStore | null>(null)
  const captureLocalRef = useRef<() => Promise<void>>(async () => undefined)
  const uploadCloudRef = useRef<(required: boolean) => Promise<boolean>>(
    async () => true
  )

  const updateSaveState = useCallback((state: CloudSaveState) => {
    if (mountedRef.current) setSaveState(state)
  }, [])

  const updateUnsynced = useCallback((value: boolean) => {
    if (mountedRef.current) setHasUnsyncedChanges(value)
  }, [])

  const store = useCallback(() => {
    storeRef.current ??= new IndexedDbDocumentStore()
    return storeRef.current
  }, [])

  const clearTimer = useCallback((ref: React.RefObject<number | null>) => {
    if (ref.current === null) return
    window.clearTimeout(ref.current)
    ref.current = null
  }, [])

  const clearCloudTimers = useCallback(() => {
    clearTimer(cloudTimerRef)
    clearTimer(maxWaitTimerRef)
    clearTimer(retryTimerRef)
  }, [clearTimer])

  const persistMirror = useCallback(
    async (
      job: RuntimeSaveJob,
      state: "pending" | "synced",
      synchronizedRevision?: number,
      versionId?: string
    ) => {
      const viewState = currentViewState(input.editor)
      const document: Omit<StoredDocumentV2, "slot"> = {
        activePageId: viewState.activePageId,
        activePageIndex: viewState.activePageIndex,
        cloudSync: {
          baseRevision: job.baseRevision,
          clientSaveId: job.clientSaveId,
          documentId: input.documentId,
          ownerId: input.ownerId,
          roomId: input.roomId,
          sha256: job.sha256,
          source: job.source,
          state,
          ...(synchronizedRevision !== undefined
            ? { synchronizedRevision }
            : {}),
          ...(versionId ? { versionId } : {}),
        },
        codec: "open-pencil-native-v1",
        data: job.data,
        savedAt: job.savedAt,
        schemaVersion: 2,
        title: input.documentTitle,
        viewport: {
          panX: viewState.panX,
          panY: viewState.panY,
          zoom: viewState.zoom,
        },
      }
      await store().saveCloudMirror(input.documentId, input.roomId, document)
    },
    [
      input.documentId,
      input.documentTitle,
      input.editor,
      input.ownerId,
      input.roomId,
      store,
    ]
  )

  const enqueue = useCallback(
    async (job: RuntimeSaveJob) => {
      const queue = queuedJobsRef.current
      const superseded = queue.filter((candidate) => !candidate.started)
      queuedJobsRef.current = queue.filter((candidate) => candidate.started)
      await Promise.all(
        superseded.map((candidate) =>
          store()
            .deleteCloudSaveJob(candidate.key)
            .catch(() => undefined)
        )
      )
      queuedJobsRef.current.push(job)
      updateUnsynced(true)
    },
    [store, updateUnsynced]
  )

  const captureLocal = useCallback(async () => {
    clearTimer(localTimerRef)
    if (!localDirtyRef.current) return
    if (localInFlightRef.current) {
      await localInFlightRef.current
      if (localDirtyRef.current) await captureLocalRef.current()
      return
    }

    const targetChange = changeRef.current
    const task = (async () => {
      updateSaveState("saving-local")
      const encodeStartedAt = performance.now()
      const viewState = currentViewState(input.editor)
      const data = await encodeNativeDocumentSnapshot(
        captureNativeDocumentSnapshot(input.editor.graph, {
          activePageId: viewState.activePageId,
          activePageIndex: viewState.activePageIndex,
          documentTitle: input.documentTitle,
          viewport: {
            panX: viewState.panX,
            panY: viewState.panY,
            zoom: viewState.zoom,
          },
        })
      )
      const clientSaveId = crypto.randomUUID()
      const sha256 = await sha256Hex(data)
      console.info(
        JSON.stringify({
          byteLength: data.byteLength,
          codec: "open-pencil-native-v1",
          durationMs: Math.round(performance.now() - encodeStartedAt),
          event: "document.native_encode",
          resultClass: "success",
          source: migrationRef.current ? "migration" : "autosave",
        })
      )
      const job: RuntimeSaveJob = {
        baseRevision: revisionRef.current,
        change: targetChange,
        clientSaveId,
        codec: "open-pencil-native-v1",
        data,
        documentId: input.documentId,
        key: cloudJobKey(input.ownerId, input.documentId, clientSaveId),
        ownerId: input.ownerId,
        savedAt: Date.now(),
        sha256,
        source: migrationRef.current ? "migration" : "autosave",
        started: false,
      }
      await store().saveCloudSaveJob(job)
      await persistMirror(job, "pending")
      await enqueue(job)
      localSavedChangeRef.current = targetChange
      localDirtyRef.current = changeRef.current !== targetChange
      updateSaveState(navigator.onLine ? "saving-cloud" : "offline")
    })()
      .catch((error) => {
        localDirtyRef.current = true
        updateSaveState("error")
        console.error(
          JSON.stringify({
            event: "document.local_checkpoint.failed",
            message: error instanceof Error ? error.message : String(error),
            resultClass: "indexeddb_or_codec_error",
          })
        )
        throw error
      })
      .finally(() => {
        localInFlightRef.current = null
      })
    localInFlightRef.current = task
    await task
    if (localDirtyRef.current) await captureLocalRef.current()
  }, [
    clearTimer,
    enqueue,
    input.documentId,
    input.documentTitle,
    input.editor,
    input.ownerId,
    persistMirror,
    store,
    updateSaveState,
  ])

  useEffect(() => {
    captureLocalRef.current = captureLocal
  }, [captureLocal])

  const scheduleRetry = useCallback(() => {
    const index = Math.min(retryCountRef.current, RETRY_DELAYS_MS.length - 1)
    retryCountRef.current += 1
    clearTimer(retryTimerRef)
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null
      void uploadCloudRef.current(false)
    }, RETRY_DELAYS_MS[index])
  }, [clearTimer])

  const uploadCloud = useCallback(
    async (required: boolean): Promise<boolean> => {
      clearCloudTimers()
      try {
        await captureLocalRef.current()
      } catch {
        return false
      }
      if (cloudInFlightRef.current) {
        const result = await cloudInFlightRef.current
        if (result && queuedJobsRef.current.length > 0) {
          return uploadCloudRef.current(required)
        }
        return result
      }
      const credential = credentialRef.current
      if (!enabledRef.current || !credential) {
        updateSaveState("read-only")
        return queuedJobsRef.current.length === 0
      }
      if (!navigator.onLine) {
        updateSaveState("offline")
        return queuedJobsRef.current.length === 0
      }

      const wait =
        CLOUD_SAVE_MIN_INTERVAL_MS - (Date.now() - lastUploadAtRef.current)
      if (wait > 0 && !required) {
        cloudTimerRef.current = window.setTimeout(() => {
          cloudTimerRef.current = null
          void uploadCloudRef.current(false)
        }, wait)
        return false
      }

      const task = (async () => {
        while (queuedJobsRef.current.length > 0) {
          const job = queuedJobsRef.current[0]
          if (!job.started) {
            job.baseRevision = revisionRef.current
            job.started = true
            await store().saveCloudSaveJob(job)
            await persistMirror(job, "pending")
          }
          updateSaveState("saving-cloud")
          const uploadStartedAt = performance.now()
          const attemptRetryCount = retryCountRef.current
          try {
            const result = await saveCloudDocumentSnapshot({
              baseRevision: job.baseRevision,
              clientSaveId: job.clientSaveId,
              codec: job.codec,
              credential,
              data: job.data,
              documentId: job.documentId,
              sha256: job.sha256,
              source: job.source,
            })
            revisionRef.current = result.revision
            lastUploadAtRef.current = Date.now()
            retryCountRef.current = 0
            migrationRef.current = false
            queuedJobsRef.current.shift()
            await persistMirror(
              job,
              "synced",
              result.revision,
              result.versionId
            )
            await store().deleteCloudSaveJob(job.key)
            if (mountedRef.current) setLastSavedAt(Date.now())
            console.info(
              JSON.stringify({
                byteLength: job.data.byteLength,
                codec: job.codec,
                durationMs: Math.round(performance.now() - uploadStartedAt),
                event: "document.cloud_commit",
                resultClass: "success",
                retryCount: attemptRetryCount,
                source: job.source,
              })
            )
          } catch (error) {
            if (error instanceof CloudDocumentError) {
              if (error.code === "LEASE_LOST") {
                enabledRef.current = false
                updateSaveState("read-only")
                input.onLeaseLost()
                return false
              }
              if (error.code === "REVISION_CONFLICT") {
                enabledRef.current = false
                updateSaveState("conflict")
                input.onConflict()
                return false
              }
            }
            updateSaveState(navigator.onLine ? "error" : "offline")
            console.error(
              JSON.stringify({
                byteLength: job.data.byteLength,
                codec: job.codec,
                durationMs: Math.round(performance.now() - uploadStartedAt),
                event: "document.cloud_commit",
                resultClass:
                  error instanceof CloudDocumentError
                    ? error.code
                    : navigator.onLine
                      ? "network_or_storage_error"
                      : "offline",
                retryCount: attemptRetryCount,
                source: job.source,
              })
            )
            if (!required) scheduleRetry()
            return false
          }
        }
        const clean = !localDirtyRef.current
        updateUnsynced(!clean)
        if (clean) updateSaveState("saved")
        return clean
      })().finally(() => {
        cloudInFlightRef.current = null
      })
      cloudInFlightRef.current = task
      return task
    },
    [
      clearCloudTimers,
      input,
      persistMirror,
      scheduleRetry,
      store,
      updateSaveState,
      updateUnsynced,
    ]
  )

  useEffect(() => {
    uploadCloudRef.current = uploadCloud
  }, [uploadCloud])

  const flush = useCallback(
    async (options: { requireCloud?: boolean } = {}) => {
      try {
        await captureLocalRef.current()
        if (options.requireCloud) return uploadCloudRef.current(true)
        void uploadCloudRef.current(false)
        return true
      } catch {
        return false
      }
    },
    []
  )

  const scheduleSave = useCallback(() => {
    if (!enabledRef.current || !credentialRef.current) return
    changeRef.current += 1
    localDirtyRef.current = true
    updateUnsynced(true)
    updateSaveState("saving-local")
    clearTimer(localTimerRef)
    localTimerRef.current = window.setTimeout(() => {
      localTimerRef.current = null
      void captureLocalRef.current().catch(() => undefined)
    }, LOCAL_SAVE_DEBOUNCE_MS)
    clearTimer(cloudTimerRef)
    cloudTimerRef.current = window.setTimeout(() => {
      cloudTimerRef.current = null
      void uploadCloudRef.current(false)
    }, CLOUD_SAVE_DEBOUNCE_MS)
    maxWaitTimerRef.current ??= window.setTimeout(() => {
      maxWaitTimerRef.current = null
      void uploadCloudRef.current(false)
    }, CLOUD_SAVE_MAX_WAIT_MS)
  }, [clearTimer, updateSaveState, updateUnsynced])

  const scheduleViewState = useCallback(() => {
    scheduleSave()
    clearTimer(viewTimerRef)
    viewTimerRef.current = window.setTimeout(() => {
      viewTimerRef.current = null
      void updateCloudDocument(input.documentId, {
        viewState: currentViewState(input.editor),
      }).catch(() => undefined)
    }, VIEW_STATE_DEBOUNCE_MS)
  }, [clearTimer, input.documentId, input.editor, scheduleSave])

  useEffect(() => {
    if (previousTitleRef.current === input.documentTitle) return
    previousTitleRef.current = input.documentTitle
    scheduleSave()
  }, [input.documentTitle, scheduleSave])

  useEffect(() => {
    const stops = [
      input.editor.onEditorEvent("node:created", scheduleSave),
      input.editor.onEditorEvent("node:updated", scheduleSave),
      input.editor.onEditorEvent("node:deleted", scheduleSave),
      input.editor.onEditorEvent("node:reparented", scheduleSave),
      input.editor.onEditorEvent("node:reordered", scheduleSave),
      input.editor.onEditorEvent("page:changed", scheduleViewState),
      input.editor.onEditorEvent("viewport:changed", scheduleViewState),
    ]
    return () => {
      for (const stop of stops) stop()
    }
  }, [input.editor, scheduleSave, scheduleViewState])

  useEffect(() => {
    credentialRef.current = input.credential
    enabledRef.current = Boolean(input.credential)
    if (!input.credential) {
      updateSaveState("read-only")
      return
    }
    let active = true
    void store()
      .listCloudSaveJobs(input.ownerId, input.documentId)
      .then((jobs) => {
        if (!active) return
        if (jobs.length === 0) {
          if (!localDirtyRef.current && !migrationRef.current) {
            updateUnsynced(false)
            updateSaveState("saved")
          }
          return
        }
        queuedJobsRef.current = jobs.map((job, index) => ({
          ...job,
          change: index,
        }))
        updateUnsynced(true)
        updateSaveState(navigator.onLine ? "saving-cloud" : "offline")
        void uploadCloudRef.current(false)
      })
    if (migrationRef.current) scheduleSave()
    return () => {
      active = false
    }
  }, [
    input.credential,
    input.documentId,
    input.ownerId,
    scheduleSave,
    store,
    updateSaveState,
    updateUnsynced,
  ])

  useEffect(() => {
    const online = () => {
      if (queuedJobsRef.current.length > 0 || localDirtyRef.current) {
        void uploadCloudRef.current(false)
      }
    }
    const offline = () => {
      if (queuedJobsRef.current.length > 0 || localDirtyRef.current) {
        updateSaveState("offline")
      }
    }
    const pageHide = () => {
      void captureLocalRef.current().catch(() => undefined)
      void uploadCloudRef.current(false)
    }
    const visibility = () => {
      if (document.visibilityState === "hidden") pageHide()
    }
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (
        !localDirtyRef.current &&
        queuedJobsRef.current.length === 0 &&
        !cloudInFlightRef.current
      ) {
        return
      }
      void captureLocalRef.current().catch(() => undefined)
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("online", online)
    window.addEventListener("offline", offline)
    window.addEventListener("pagehide", pageHide)
    window.addEventListener("beforeunload", beforeUnload)
    document.addEventListener("visibilitychange", visibility)
    return () => {
      window.removeEventListener("online", online)
      window.removeEventListener("offline", offline)
      window.removeEventListener("pagehide", pageHide)
      window.removeEventListener("beforeunload", beforeUnload)
      document.removeEventListener("visibilitychange", visibility)
    }
  }, [updateSaveState])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      enabledRef.current = false
      clearTimer(localTimerRef)
      clearCloudTimers()
      clearTimer(viewTimerRef)
    }
  }, [clearCloudTimers, clearTimer])

  const retry = useCallback(() => {
    retryCountRef.current = 0
    void uploadCloudRef.current(false)
  }, [])

  return {
    flush,
    hasUnsyncedChanges,
    lastSavedAt,
    retry,
    revisionRef,
    saveState,
  }
}
