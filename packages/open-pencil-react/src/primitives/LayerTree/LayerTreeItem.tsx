import { useMemo, type HTMLAttributes, type ReactNode } from "react"

import { useLayerTree } from "./context"
import type { LayerDragInstruction } from "./drag"
import type { LayerNode } from "./model"

export type LayerTreeItemActions = {
  rename: (name: string) => void
  select: (additive?: boolean) => void
  toggleExpand: () => void
  toggleLock: () => void
  toggleVisibility: () => void
}

export type LayerTreeItemRenderProps = {
  actions: LayerTreeItemActions
  dropInstruction: LayerDragInstruction | null
  hasChildren: boolean
  isDragging: boolean
  isDropTarget: boolean
  isExpanded: boolean
  isSelected: boolean
  level: number
  node: LayerNode
  padLeft: string
  rowProps: HTMLAttributes<HTMLDivElement> & {
    "data-layer-node-id": string
    ref: (element: HTMLDivElement | null) => void
  }
}

export type LayerTreeItemProps = {
  children: (props: LayerTreeItemRenderProps) => ReactNode
  hasChildren?: boolean
  level?: number
  node: LayerNode
}

export function LayerTreeItem({
  children,
  hasChildren,
  level,
  node,
}: LayerTreeItemProps) {
  const ctx = useLayerTree()
  const nodeLevel = level ?? node.level
  const nodeHasChildren = hasChildren ?? Boolean(node.children?.length)
  const isSelected = ctx.selectedIds.has(node.id)
  const isDragging = ctx.draggingId === node.id
  const isDropTarget = ctx.instructionTargetId === node.id
  const isExpanded = ctx.expanded.includes(node.id)
  const dropInstruction = isDropTarget ? ctx.instruction : null
  const padLeft = `${8 + (nodeLevel - 1) * ctx.indentPerLevel}px`
  const actions = useMemo<LayerTreeItemActions>(
    () => ({
      rename: (name: string) => ctx.actions.rename(node.id, name),
      select: (additive = false) => ctx.actions.select(node.id, additive),
      toggleExpand: () => ctx.actions.toggleExpand(node.id),
      toggleLock: () => ctx.actions.toggleLock(node.id),
      toggleVisibility: () => ctx.actions.toggleVisibility(node.id),
    }),
    [ctx.actions, node.id]
  )
  const rowProps = {
    "data-layer-node-id": node.id,
    onPointerDown: (event) => ctx.startDrag(node.id, event),
    ref: ctx.registerRow(node.id),
  } satisfies LayerTreeItemRenderProps["rowProps"]

  return children({
    actions,
    dropInstruction,
    hasChildren: nodeHasChildren,
    isDragging,
    isDropTarget,
    isExpanded,
    isSelected,
    level: nodeLevel,
    node,
    padLeft,
    rowProps,
  })
}
