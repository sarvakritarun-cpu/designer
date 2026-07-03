import { getAbsoluteRotation, getWorldHandles } from "@open-pencil/core/canvas"
import {
  CORNER_ROTATE_ZONE,
  HANDLE_HIT_RADIUS,
} from "@open-pencil/core/constants"
import type { Editor } from "@open-pencil/core/editor"
import type { SceneGraph, SceneNode } from "@open-pencil/core/scene-graph"
import type { Vector } from "@open-pencil/core/types"

import type { CornerPosition, HandlePosition } from "./types"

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

function getCursorAngleFromHandle(
  handle: HandlePosition,
  rotation: number
): number {
  const map: Record<HandlePosition, [number, number]> = {
    nw: [1, 1],
    n: [0, 1],
    ne: [-1, 1],
    e: [1, 0],
    se: [-1, -1],
    s: [0, -1],
    sw: [1, -1],
    w: [-1, 0],
  }

  const [baseX, baseY] = map[handle]
  const baseAngle = (Math.atan2(baseY, baseX) * 180) / Math.PI
  return (baseAngle - rotation + 360) % 360
}

export function getHitHandleByMatrix(
  cx: number,
  cy: number,
  node: SceneNode,
  graph: SceneGraph,
  zoom = 1
): { handle: HandlePosition; rotation: number } | null {
  const handles = getWorldHandles(node, graph)
  const radius = HANDLE_HIT_RADIUS / zoom
  const rotation = getAbsoluteRotation(node, graph)

  for (const key in handles) {
    const handle = key as HandlePosition
    const point = handles[handle]
    const dx = cx - point.x
    const dy = cy - point.y

    if (dx * dx + dy * dy <= radius * radius) {
      return {
        handle,
        rotation: getCursorAngleFromHandle(handle, rotation),
      }
    }
  }

  return null
}

export function hitTestTopRotationHandleByMatrix(
  cx: number,
  cy: number,
  node: SceneNode,
  graph: SceneGraph,
  zoom = 1
): boolean {
  const handles = getWorldHandles(node, graph)
  const rotation = getAbsoluteRotation(node, graph)
  const topMidX = (handles.nw.x + handles.ne.x) / 2
  const topMidY = (handles.nw.y + handles.ne.y) / 2
  const distance = 24 / zoom
  const radians = ((rotation - 90) * Math.PI) / 180
  const handle = {
    x: topMidX + Math.cos(radians) * distance,
    y: topMidY + Math.sin(radians) * distance,
  }
  const radius = HANDLE_HIT_RADIUS / zoom
  const dx = cx - handle.x
  const dy = cy - handle.y

  return dx * dx + dy * dy <= radius * radius
}

export function hitTestCornerRotationByMatrix(
  cx: number,
  cy: number,
  node: SceneNode,
  graph: SceneGraph,
  zoom = 1
): CornerPosition | null {
  const handles = getWorldHandles(node, graph)
  const handleRadius = HANDLE_HIT_RADIUS / zoom
  const rotateRadius = CORNER_ROTATE_ZONE / zoom
  const corners: Array<{ key: CornerPosition; point: Vector }> = [
    { key: "nw", point: handles.nw },
    { key: "ne", point: handles.ne },
    { key: "se", point: handles.se },
    { key: "sw", point: handles.sw },
  ]

  for (const { key, point } of corners) {
    const dx = cx - point.x
    const dy = cy - point.y
    const distance = Math.hypot(dx, dy)

    if (distance <= handleRadius || distance > rotateRadius) {
      continue
    }

    if (key === "nw" && dx < 0 && dy < 0) {
      return key
    }
    if (key === "ne" && dx > 0 && dy < 0) {
      return key
    }
    if (key === "se" && dx > 0 && dy > 0) {
      return key
    }
    if (key === "sw" && dx < 0 && dy > 0) {
      return key
    }
  }

  return null
}

function svgCursor(svg: string, x = 12, y = 12) {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x} ${y}, auto`
}

const resizeCursorCache = new Map<number, string>()

export function buildResizeCursor(angleDeg: number): string {
  const normalized = ((Math.round(angleDeg) % 360) + 360) % 360
  const cached = resizeCursorCache.get(normalized)
  if (cached) {
    return cached
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g transform="rotate(${normalized} 12 12)"><path d="M4 12h16" fill="none" stroke="black" stroke-width="2.5" stroke-linecap="round"/><path d="M8 8 4 12l4 4M16 8l4 4-4 4" fill="none" stroke="black" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`
  const cursor = svgCursor(svg)
  resizeCursorCache.set(normalized, cursor)

  return cursor
}

const CORNER_BASE_ANGLES: Record<CornerPosition, number> = {
  nw: 0,
  ne: 90,
  se: 180,
  sw: 270,
}
const rotationCursorCache = new Map<number, string>()

export function buildRotationCursor(angleDeg: number): string {
  const normalized = ((Math.round(angleDeg) % 360) + 360) % 360
  const cached = rotationCursorCache.get(normalized)
  if (cached) {
    return cached
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g transform="rotate(${normalized} 12 12)"><path d="M7.5 7.5A6.5 6.5 0 0 1 18.5 12" fill="none" stroke="black" stroke-width="2.25" stroke-linecap="round"/><path d="M18.5 7.5V12h-4.5" fill="none" stroke="black" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.5 16.5A6.5 6.5 0 0 1 5.5 12" fill="none" stroke="black" stroke-width="2.25" stroke-linecap="round"/><path d="M5.5 16.5V12H10" fill="none" stroke="black" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`
  const cursor = svgCursor(svg)
  rotationCursorCache.set(normalized, cursor)

  return cursor
}

export function cornerRotationCursor(
  corner: CornerPosition,
  nodeRotation = 0
): string {
  return buildRotationCursor(CORNER_BASE_ANGLES[corner] - nodeRotation)
}
