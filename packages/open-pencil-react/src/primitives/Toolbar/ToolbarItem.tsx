import { useMemo, type ReactNode } from "react"

import type { Tool } from "@open-pencil/core/editor"

import { useToolbar } from "./context"

export type ToolbarItemActions = {
  select: () => void
}

export type ToolbarItemRenderProps = {
  actions: ToolbarItemActions
  active: boolean
  tool: Tool
}

export type ToolbarItemProps = {
  children: (props: ToolbarItemRenderProps) => ReactNode
  tool: Tool
}

export function ToolbarItem({ children, tool }: ToolbarItemProps) {
  const { activeTool, setTool } = useToolbar()
  const active = activeTool === tool
  const actions = useMemo(
    () => ({
      select: () => setTool(tool),
    }),
    [setTool, tool]
  )

  return children({ actions, active, tool })
}
