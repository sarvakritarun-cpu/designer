import type { Tool } from "@open-pencil/core/editor"

import { useEditor } from "./context"
import { useEditorVersion } from "./store"

export type ViewportState = {
  panX: number
  panY: number
  zoom: number
  activeTool: Tool
  currentPageId: string
}

export function useViewportState(): ViewportState {
  const editor = useEditor()
  useEditorVersion()

  return {
    panX: editor.state.panX,
    panY: editor.state.panY,
    zoom: editor.state.zoom,
    activeTool: editor.state.activeTool,
    currentPageId: editor.state.currentPageId,
  }
}
