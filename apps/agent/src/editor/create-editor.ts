import type { SceneGraph } from "@open-pencil/core/scene-graph"
import { createDefaultEditorState } from "@open-pencil/core/editor"

import { createEditor } from "@workspace/open-pencil-react"

import type { StoredViewport } from "./persistence/document-store"

export interface RestoredEditorState {
  activePageId: string
  activePageIndex: number
  documentTitle: string
  viewport: StoredViewport
}

export type EditorViewportSize = {
  height: number
  width: number
}

export function createAppEditor(
  graph?: SceneGraph,
  restoredState?: RestoredEditorState,
  getViewportSize: () => EditorViewportSize = () => ({
    width: window.innerWidth,
    height: window.innerHeight,
  })
) {
  const pages = graph?.getPages() ?? []
  const firstPageId = pages[0]?.id
  const restoredPageIsValid =
    restoredState &&
    graph?.getNode(restoredState.activePageId)?.type === "CANVAS"
  const indexedPageId = restoredState
    ? pages[restoredState.activePageIndex]?.id
    : undefined
  const pageId =
    (restoredPageIsValid
      ? restoredState.activePageId
      : (indexedPageId ?? firstPageId)) ?? ""
  const state = graph ? createDefaultEditorState(pageId) : undefined

  if (state && restoredState) {
    state.documentName = restoredState.documentTitle
    state.panX = restoredState.viewport.panX
    state.panY = restoredState.viewport.panY
    state.zoom = restoredState.viewport.zoom
  }

  return createEditor({
    graph,
    state,
    getViewportSize,
  })
}

export function createEmptyEditor() {
  return createAppEditor()
}

export function setEditorDocumentTitle(
  editor: ReturnType<typeof createAppEditor>,
  title: string
) {
  editor.state.documentName = title
}
