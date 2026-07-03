import {
  DEFAULT_TEXT_HEIGHT,
  DEFAULT_TEXT_WIDTH,
} from "@open-pencil/core/constants"
import type { Editor } from "@open-pencil/core/editor"

import type { DragDraw } from "./types"
import { TOOL_TO_NODE } from "./types"

export function isDrawingTool(activeTool: string) {
  return activeTool in TOOL_TO_NODE && activeTool !== "TEXT"
}

export function toolCursor(activeTool: string): string | null {
  if (activeTool === "TEXT") {
    return "text"
  }

  if (activeTool === "PEN" || isDrawingTool(activeTool)) {
    return "crosshair"
  }

  return null
}

export function startTextTool(cx: number, cy: number, editor: Editor) {
  const nodeId = editor.createShape(
    "TEXT",
    cx,
    cy,
    DEFAULT_TEXT_WIDTH,
    DEFAULT_TEXT_HEIGHT
  )
  editor.graph.updateNode(nodeId, { text: "" })
  editor.select([nodeId])
  editor.startTextEditing(nodeId)
  editor.setTool("SELECT")
  editor.requestRender()

  return nodeId
}

export function startShapeDraw(
  cx: number,
  cy: number,
  pointerId: number,
  editor: Editor
): DragDraw | null {
  const nodeType = TOOL_TO_NODE[editor.state.activeTool]
  if (!nodeType || nodeType === "TEXT") {
    return null
  }

  editor.undo.beginBatch("Create shape")
  const nodeId = editor.createShape(nodeType, cx, cy, 0, 0)
  editor.select([nodeId])

  return {
    type: "draw",
    pointerId,
    startX: cx,
    startY: cy,
    nodeId,
  }
}

export function handleDrawMove(
  drag: DragDraw,
  cx: number,
  cy: number,
  shiftKey: boolean,
  editor: Editor
) {
  let width = cx - drag.startX
  let height = cy - drag.startY

  if (shiftKey) {
    const size = Math.max(Math.abs(width), Math.abs(height))
    width = Math.sign(width || 1) * size
    height = Math.sign(height || 1) * size
  }

  editor.updateNode(drag.nodeId, {
    x: width < 0 ? drag.startX + width : drag.startX,
    y: height < 0 ? drag.startY + height : drag.startY,
    width: Math.abs(width),
    height: Math.abs(height),
  })
}

export function handleDrawUp(drag: DragDraw, editor: Editor) {
  const node = editor.graph.getNode(drag.nodeId)
  if (!node) {
    editor.undo.rollbackBatch()
    editor.setTool("SELECT")
    editor.requestRender()
    return
  }

  if (node.width < 2 && node.height < 2) {
    editor.updateNode(drag.nodeId, { width: 100, height: 100 })
  }

  if (node.type === "SECTION") {
    editor.adoptNodesIntoSection(node.id)
  }

  editor.commitResize(drag.nodeId, {
    x: drag.startX,
    y: drag.startY,
    width: 0,
    height: 0,
  })
  editor.undo.commitBatch()
  editor.setTool("SELECT")
  editor.requestRender()
}
