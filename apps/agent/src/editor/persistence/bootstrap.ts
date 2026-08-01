import { parseFigFile } from "@open-pencil/core/io/formats/fig"
import type { SceneGraph } from "@open-pencil/core/scene-graph"

import { createAppEditor } from "../create-editor"
import {
  documentArrayBuffer,
  isStoredDocument,
  type DocumentStore,
  type StoredDocument,
} from "./document-store"
import { decodeNativeDocumentSnapshot } from "./native-snapshot"

export const LEGACY_TITLE_STORAGE_KEY = "open-pencil.document-title"

export interface ReadyDocumentSession {
  editor: ReturnType<typeof createAppEditor>
  initialDirty: boolean
  preservePrevious: boolean
  roomId: string
  roomIsEphemeral: boolean
  store: DocumentStore | null
  title: string
}

export interface RecoveryCandidate {
  document: StoredDocument
  graph: SceneGraph
}

export interface DocumentRecovery {
  current: unknown | null
  previous: RecoveryCandidate | null
  reason: Error
  roomId: string
}

export type DocumentLoadResult =
  | { kind: "ready"; session: ReadyDocumentSession }
  | { kind: "recovery"; recovery: DocumentRecovery }

function legacyTitle() {
  return localStorage.getItem(LEGACY_TITLE_STORAGE_KEY)?.trim() || "Untitled"
}

function readyFromDocument(
  document: StoredDocument,
  graph: SceneGraph,
  store: DocumentStore,
  roomId: string,
  options: { initialDirty?: boolean; preservePrevious?: boolean } = {}
): ReadyDocumentSession {
  return {
    editor: createAppEditor(graph, {
      activePageId: document.activePageId,
      activePageIndex: document.activePageIndex,
      documentTitle: document.title,
      viewport: document.viewport,
    }),
    title: document.title,
    store,
    initialDirty: Boolean(
      options.initialDirty || document.codec === "open-pencil-fig"
    ),
    preservePrevious:
      options.preservePrevious ?? document.codec === "open-pencil-fig",
    roomId,
    roomIsEphemeral: false,
  }
}

async function parseStoredDocument(document: StoredDocument) {
  if (document.codec === "open-pencil-native-v1") {
    return (await decodeNativeDocumentSnapshot(document.data)).graph
  }
  return parseFigFile(documentArrayBuffer(document), { populate: "all" })
}

async function validPrevious(
  value: unknown
): Promise<RecoveryCandidate | null> {
  if (!isStoredDocument(value)) return null
  try {
    return { document: value, graph: await parseStoredDocument(value) }
  } catch {
    return null
  }
}

export async function loadDocumentSession(
  store: DocumentStore
): Promise<DocumentLoadResult> {
  const roomId = await store.getOrCreateBridgeRoomId()
  const generations = await store.loadGenerations()
  if (!generations.current && !generations.previous) {
    const title = legacyTitle()
    const editor = createAppEditor()
    editor.state.documentName = title
    return {
      kind: "ready",
      session: {
        editor,
        title,
        store,
        initialDirty: false,
        preservePrevious: false,
        roomId,
        roomIsEphemeral: false,
      },
    }
  }

  if (isStoredDocument(generations.current)) {
    try {
      const graph = await parseStoredDocument(generations.current)
      return {
        kind: "ready",
        session: readyFromDocument(generations.current, graph, store, roomId),
      }
    } catch (error) {
      return {
        kind: "recovery",
        recovery: {
          current: generations.current,
          previous: await validPrevious(generations.previous),
          reason:
            error instanceof Error
              ? error
              : new Error("The current autosave could not be restored"),
          roomId,
        },
      }
    }
  }

  return {
    kind: "recovery",
    recovery: {
      current: generations.current,
      previous: await validPrevious(generations.previous),
      reason: new Error(
        "The current autosave has an unsupported or invalid format"
      ),
      roomId,
    },
  }
}

export function restorePreviousSession(
  candidate: RecoveryCandidate,
  store: DocumentStore,
  roomId: string
): ReadyDocumentSession {
  return readyFromDocument(candidate.document, candidate.graph, store, roomId, {
    initialDirty: true,
    preservePrevious: true,
  })
}

export function createUnsavedSession(): ReadyDocumentSession {
  return {
    editor: createAppEditor(),
    title: "Untitled",
    store: null,
    initialDirty: false,
    preservePrevious: false,
    roomId: crypto.randomUUID(),
    roomIsEphemeral: true,
  }
}

export function createEmptyStoredSession(
  store: DocumentStore,
  roomId: string
): ReadyDocumentSession {
  return {
    editor: createAppEditor(),
    title: "Untitled",
    store,
    initialDirty: false,
    preservePrevious: false,
    roomId,
    roomIsEphemeral: false,
  }
}

export function recoveryBytes(value: unknown): Uint8Array | null {
  if (!value || typeof value !== "object") return null
  const data = (value as { data?: unknown }).data
  return data instanceof Uint8Array ? data : null
}
