import { useCallback, useMemo } from "react"

import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import { useEditor, useEditorVersion } from "../../editor"

export type PageListState = {
  addPage: (name?: string) => string
  currentPageId: string
  deletePage: (pageId: string) => void
  editor: Editor
  movePage: (pageId: string, index: number) => void
  pages: SceneNode[]
  renamePage: (pageId: string, name: string) => void
  switchPage: (pageId: string) => Promise<void>
}

export function usePageList(): PageListState {
  const editor = useEditor()
  useEditorVersion()
  const pages = editor.graph.getPages()
  const currentPageId = editor.state.currentPageId

  const movePage = useCallback(
    (pageId: string, index: number) => {
      const rootId = editor.graph.rootId
      const root = editor.graph.getNode(rootId)
      if (!root || !root.childIds.includes(pageId)) {
        return
      }

      const clampedIndex = Math.max(
        0,
        Math.min(index, root.childIds.length - 1)
      )
      editor.reorderChildWithUndo(pageId, rootId, clampedIndex)
    },
    [editor]
  )

  return useMemo(
    () => ({
      addPage: editor.addPage,
      currentPageId,
      deletePage: editor.deletePage,
      editor,
      movePage,
      pages,
      renamePage: editor.renamePage,
      switchPage: editor.switchPage,
    }),
    [currentPageId, editor, movePage, pages]
  )
}
