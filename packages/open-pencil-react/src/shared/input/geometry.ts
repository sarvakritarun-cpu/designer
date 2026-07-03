import type { Editor } from "@open-pencil/core/editor"

export type PointerCoords = {
  sx: number
  sy: number
  cx: number
  cy: number
}

export function getPointerCoords(
  event: Pick<MouseEvent, "clientX" | "clientY">,
  canvas: HTMLCanvasElement | null,
  editor: Editor
): PointerCoords {
  if (!canvas) {
    return { sx: 0, sy: 0, cx: 0, cy: 0 }
  }

  const rect = canvas.getBoundingClientRect()
  const sx = event.clientX - rect.left
  const sy = event.clientY - rect.top
  const { x: cx, y: cy } = editor.screenToCanvas(sx, sy)

  return { sx, sy, cx, cy }
}

export function canvasToLocalPoint(
  cx: number,
  cy: number,
  scopeId: string,
  editor: Editor
): { lx: number; ly: number } {
  const node = editor.graph.getNode(scopeId)
  if (!node) {
    return { lx: cx, ly: cy }
  }

  const abs = editor.graph.getAbsolutePosition(scopeId)
  let dx = cx - abs.x
  let dy = cy - abs.y

  if (node.rotation !== 0) {
    const halfWidth = node.width / 2
    const halfHeight = node.height / 2
    const radians = (-node.rotation * Math.PI) / 180
    const cos = Math.cos(radians)
    const sin = Math.sin(radians)
    const rotatedX = dx - halfWidth
    const rotatedY = dy - halfHeight

    dx = rotatedX * cos - rotatedY * sin + halfWidth
    dy = rotatedX * sin + rotatedY * cos + halfHeight
  }

  return { lx: dx, ly: dy }
}

export function isInsideEditorContainerBounds(
  cx: number,
  cy: number,
  containerId: string,
  editor: Editor
): boolean {
  const container = editor.graph.getNode(containerId)
  if (!container) {
    return false
  }

  const { lx, ly } = canvasToLocalPoint(cx, cy, containerId, editor)
  return lx >= 0 && lx <= container.width && ly >= 0 && ly <= container.height
}
