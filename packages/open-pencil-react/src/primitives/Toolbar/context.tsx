import { createContext, useContext } from "react"

import type { Editor, EditorToolDef, Tool } from "@open-pencil/core/editor"

export type ToolbarContext = {
  activeTool: Tool
  closeFlyout: () => void
  editor: Editor
  expandedFlyout: Tool | null
  setTool: (tool: Tool) => void
  toggleFlyout: (tool: Tool) => void
  tools: readonly EditorToolDef[]
}

export const ToolbarContext = createContext<ToolbarContext | null>(null)

export function useToolbar(): ToolbarContext {
  const ctx = useContext(ToolbarContext)
  if (!ctx) {
    throw new Error("[open-pencil] useToolbar() called outside <ToolbarRoot>")
  }
  return ctx
}
