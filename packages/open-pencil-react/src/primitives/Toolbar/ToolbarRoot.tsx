import { useMemo, useState, type ReactNode } from "react"

import {
  EDITOR_TOOLS,
  type EditorToolDef,
  type Tool,
} from "@open-pencil/core/editor"

import { useEditor, useEditorVersion } from "../../editor"
import { ToolbarContext } from "./context"

export type ToolbarActions = {
  closeFlyout: () => void
  setTool: (tool: Tool) => void
  toggleFlyout: (tool: Tool) => void
}

export type ToolbarRenderProps = {
  actions: ToolbarActions
  activeTool: Tool
  expandedFlyout: Tool | null
  tools: readonly EditorToolDef[]
}

export type ToolbarRootProps = {
  children: (props: ToolbarRenderProps) => ReactNode
  tools?: readonly EditorToolDef[]
}

export function ToolbarRoot({
  children,
  tools = EDITOR_TOOLS,
}: ToolbarRootProps) {
  const editor = useEditor()
  useEditorVersion()
  const [expandedFlyout, setExpandedFlyout] = useState<Tool | null>(null)
  const activeTool = editor.state.activeTool

  function setTool(tool: Tool) {
    editor.setTool(tool)
    setExpandedFlyout(null)
  }

  function toggleFlyout(tool: Tool) {
    setExpandedFlyout((expanded) => (expanded === tool ? null : tool))
  }

  function closeFlyout() {
    setExpandedFlyout(null)
  }

  const actions = useMemo(
    () => ({
      closeFlyout,
      setTool,
      toggleFlyout,
    }),
    []
  )

  const value = useMemo(
    () => ({
      activeTool,
      closeFlyout,
      editor,
      expandedFlyout,
      setTool,
      toggleFlyout,
      tools,
    }),
    [activeTool, editor, expandedFlyout, tools]
  )

  return (
    <ToolbarContext.Provider value={value}>
      {children({ actions, activeTool, expandedFlyout, tools })}
    </ToolbarContext.Provider>
  )
}
