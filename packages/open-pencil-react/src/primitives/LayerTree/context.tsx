import { createContext, useContext, type RefCallback } from "react"

import type { Editor } from "@open-pencil/core/editor"

import type { LayerDragInstruction, LayerDragState } from "./drag"
import type { LayerNode } from "./model"

export type LayerTreeActions = {
  rename: (id: string, name: string) => void
  select: (id: string, additive?: boolean) => void
  toggleExpand: (id: string) => void
  toggleLock: (id: string) => void
  toggleVisibility: (id: string) => void
}

export type LayerTreeContext = {
  actions: LayerTreeActions
  draggingId: string | null
  dragState: LayerDragState
  editor: Editor
  expanded: readonly string[]
  flatItems: readonly LayerNode[]
  indentPerLevel: number
  instruction: LayerDragInstruction | null
  instructionTargetId: string | null
  items: readonly LayerNode[]
  registerRow: (id: string) => RefCallback<HTMLElement>
  selectedIds: ReadonlySet<string>
  startDrag: (id: string, event: React.PointerEvent<HTMLElement>) => void
  treeVersion: number
}

export const LayerTreeContext = createContext<LayerTreeContext | null>(null)

export function useLayerTree(): LayerTreeContext {
  const ctx = useContext(LayerTreeContext)
  if (!ctx) {
    throw new Error(
      "[open-pencil] useLayerTree() called outside <LayerTreeRoot>"
    )
  }
  return ctx
}
