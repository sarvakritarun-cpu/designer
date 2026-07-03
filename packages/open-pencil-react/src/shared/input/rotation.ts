import {
  getAbsolutePositionFull,
  getAbsoluteRotation,
} from "@open-pencil/core/canvas"
import { ROTATION_SNAP_DEGREES } from "@open-pencil/core/constants"
import type { Editor } from "@open-pencil/core/editor"

import {
  buildRotationCursor,
  hitTestCornerRotationByMatrix,
  hitTestTopRotationHandleByMatrix,
} from "./geometry"
import type { DragRotate } from "./types"

export function normalizeRotation(angle: number) {
  return ((((angle + 180) % 360) + 360) % 360) - 180
}

export function tryStartRotation(
  cx: number,
  cy: number,
  pointerId: number,
  editor: Editor
): DragRotate | null {
  if (editor.state.selectedIds.size !== 1) {
    return null
  }

  const [id] = editor.state.selectedIds
  const node = editor.graph.getNode(id)
  if (!node || node.locked) {
    return null
  }

  const zoom = editor.state.zoom
  const hitRotationHandle =
    hitTestTopRotationHandleByMatrix(cx, cy, node, editor.graph, zoom) ||
    hitTestCornerRotationByMatrix(cx, cy, node, editor.graph, zoom)

  if (!hitRotationHandle) {
    return null
  }

  const abs = getAbsolutePositionFull(node, editor.graph)
  const startAngle =
    Math.atan2(cy - abs.centerY, cx - abs.centerX) * (180 / Math.PI)

  return {
    type: "rotate",
    pointerId,
    cursor: buildRotationCursor(-getAbsoluteRotation(node, editor.graph)),
    nodeId: id,
    centerX: abs.centerX,
    centerY: abs.centerY,
    startAngle,
    origRotation: node.rotation,
  }
}

export function handleRotateMove(
  drag: DragRotate,
  cx: number,
  cy: number,
  shiftKey: boolean,
  editor: Editor
) {
  const currentAngle =
    Math.atan2(cy - drag.centerY, cx - drag.centerX) * (180 / Math.PI)
  const delta = normalizeRotation(currentAngle - drag.startAngle)
  let rotation = drag.origRotation + delta

  if (shiftKey) {
    rotation =
      Math.round(rotation / ROTATION_SNAP_DEGREES) * ROTATION_SNAP_DEGREES
  }

  editor.setRotationPreview({
    nodeId: drag.nodeId,
    angle: normalizeRotation(rotation),
  })
}

export function commitRotationPreview(drag: DragRotate, editor: Editor) {
  const preview = editor.state.rotationPreview
  if (preview) {
    editor.updateNode(drag.nodeId, { rotation: preview.angle })
    editor.commitRotation(drag.nodeId, drag.origRotation)
  }
  editor.setRotationPreview(null)
}
