import { getAbsoluteRotation } from "@open-pencil/core/canvas"
import type { Editor } from "@open-pencil/core/editor"

import {
  buildResizeCursor,
  buildRotationCursor,
  cornerRotationCursor,
  getHitHandleByMatrix,
  hitTestCornerRotationByMatrix,
  hitTestTopRotationHandleByMatrix,
} from "./geometry"

function resizeCursorForSelection(cx: number, cy: number, editor: Editor) {
  for (const id of editor.state.selectedIds) {
    const node = editor.graph.getNode(id)
    if (!node || node.locked) {
      continue
    }

    const handleHit = getHitHandleByMatrix(
      cx,
      cy,
      node,
      editor.graph,
      editor.state.zoom
    )
    if (handleHit) {
      return buildResizeCursor(handleHit.rotation)
    }
  }

  return null
}

function rotationCursorForSelection(cx: number, cy: number, editor: Editor) {
  if (editor.state.selectedIds.size !== 1) {
    return null
  }

  const [id] = editor.state.selectedIds
  const node = editor.graph.getNode(id)
  if (!node || node.locked) {
    return null
  }

  const absoluteRotation = getAbsoluteRotation(node, editor.graph)
  const corner = hitTestCornerRotationByMatrix(
    cx,
    cy,
    node,
    editor.graph,
    editor.state.zoom
  )

  if (corner) {
    return cornerRotationCursor(corner, absoluteRotation)
  }

  if (
    hitTestTopRotationHandleByMatrix(
      cx,
      cy,
      node,
      editor.graph,
      editor.state.zoom
    )
  ) {
    return buildRotationCursor(-absoluteRotation)
  }

  return null
}

export function getTransformCursor(cx: number, cy: number, editor: Editor) {
  return (
    resizeCursorForSelection(cx, cy, editor) ??
    rotationCursorForSelection(cx, cy, editor)
  )
}
