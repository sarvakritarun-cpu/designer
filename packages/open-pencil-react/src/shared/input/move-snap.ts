import {
  computeSelectionBounds,
  computeSnap,
  type SceneNode,
} from "@open-pencil/core/scene-graph"
import type { Editor } from "@open-pencil/core/editor"

import type { DragMove } from "./types"

export function applyMoveSnap(
  drag: DragMove,
  dx: number,
  dy: number,
  editor: Editor
): { dx: number; dy: number } {
  const selectedNodes: SceneNode[] = []

  for (const [id, original] of drag.originals) {
    const node = editor.graph.getNode(id)
    if (!node) {
      continue
    }

    const absolute = editor.graph.getAbsolutePosition(id)
    const parentAbsolute = node.parentId
      ? editor.graph.getAbsolutePosition(node.parentId)
      : { x: 0, y: 0 }

    selectedNodes.push({
      ...node,
      x: absolute.x - parentAbsolute.x - node.x + original.x + dx,
      y: absolute.y - parentAbsolute.y - node.y + original.y + dy,
    })
  }

  const bounds = computeSelectionBounds(selectedNodes)
  if (!bounds) {
    editor.setSnapGuides([])
    return { dx, dy }
  }

  const firstId = drag.originals.keys().next().value
  const firstNode = firstId ? editor.graph.getNode(firstId) : null
  const parentId = firstNode?.parentId ?? editor.state.currentPageId
  const parentAbsolute = !editor.isTopLevel(parentId)
    ? editor.graph.getAbsolutePosition(parentId)
    : { x: 0, y: 0 }
  const targets = editor.graph.getChildren(parentId).map((node) => ({
    ...node,
    x: node.x + parentAbsolute.x,
    y: node.y + parentAbsolute.y,
  }))
  const absoluteBounds = {
    x: bounds.x + parentAbsolute.x,
    y: bounds.y + parentAbsolute.y,
    width: bounds.width,
    height: bounds.height,
  }
  const snap = computeSnap(editor.state.selectedIds, absoluteBounds, targets)

  editor.setSnapGuides(snap.guides)

  return {
    dx: dx + snap.dx,
    dy: dy + snap.dy,
  }
}
