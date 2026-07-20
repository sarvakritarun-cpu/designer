import { parseFigFile } from "@open-pencil/core/io/formats/fig"
import type { SceneGraph } from "@open-pencil/core/scene-graph"
import { sanitizeUnsupportedAgentFonts } from "@workspace/open-pencil-react"

import { createAppEditor } from "../create-editor"
import {
  documentArrayBuffer,
  isStoredDocument,
  type DocumentStore,
  type StoredDocumentV1,
} from "./document-store"

export const LEGACY_TITLE_STORAGE_KEY = "open-pencil.document-title"

export interface ReadyDocumentSession {
  editor: ReturnType<typeof createAppEditor>
  title: string
  store: DocumentStore | null
  initialDirty: boolean
  preservePrevious: boolean
}

export interface RecoveryCandidate {
  document: StoredDocumentV1
  graph: SceneGraph
}

export interface DocumentRecovery {
  current: unknown | null
  previous: RecoveryCandidate | null
  reason: Error
}

export type DocumentLoadResult =
  | { kind: "ready"; session: ReadyDocumentSession }
  | { kind: "recovery"; recovery: DocumentRecovery }

function legacyTitle() {
  return localStorage.getItem(LEGACY_TITLE_STORAGE_KEY)?.trim() || "Untitled"
}

function readyFromDocument(
  document: StoredDocumentV1,
  graph: SceneGraph,
  store: DocumentStore,
  options: { initialDirty?: boolean; preservePrevious?: boolean } = {}
): ReadyDocumentSession {
  const sanitizedFonts = sanitizeUnsupportedAgentFonts(graph) > 0

  return {
    editor: createAppEditor(graph, {
      activePageId: document.activePageId,
      activePageIndex: document.activePageIndex,
      documentTitle: document.title,
      viewport: document.viewport,
    }),
    title: document.title,
    store,
    initialDirty: Boolean(options.initialDirty || sanitizedFonts),
    preservePrevious: options.preservePrevious ?? false,
  }
}

async function parseStoredDocument(document: StoredDocumentV1) {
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
      },
    }
  }

  if (isStoredDocument(generations.current)) {
    try {
      const graph = await parseStoredDocument(generations.current)
      return {
        kind: "ready",
        session: readyFromDocument(generations.current, graph, store),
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
    },
  }
}

export function restorePreviousSession(
  candidate: RecoveryCandidate,
  store: DocumentStore
): ReadyDocumentSession {
  return readyFromDocument(candidate.document, candidate.graph, store, {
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
  }
}

export function createEmptyStoredSession(
  store: DocumentStore
): ReadyDocumentSession {
  return {
    editor: createAppEditor(),
    title: "Untitled",
    store,
    initialDirty: false,
    preservePrevious: false,
  }
}

export function recoveryBytes(value: unknown): Uint8Array | null {
  if (!value || typeof value !== "object") return null
  const data = (value as { data?: unknown }).data
  return data instanceof Uint8Array ? data : null
}
