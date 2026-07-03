import type { VectorNetwork } from "@open-pencil/core/scene-graph"
import type { Rect } from "@open-pencil/core/types"

export type HandlePosition = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w"

export type CornerPosition = "nw" | "ne" | "se" | "sw"

export type DragOriginal = {
  x: number
  y: number
  parentId: string
}

export type DragMove = {
  type: "move"
  startX: number
  startY: number
  currentX: number
  currentY: number
  startScreenX: number
  startScreenY: number
  dragStarted: boolean
  originals: Map<string, DragOriginal>
  duplicated?: boolean
  duplicatedPreviousSelection?: Set<string>
}

export type DragPan = {
  type: "pan"
  pointerId: number
  startScreenX: number
  startScreenY: number
  startPanX: number
  startPanY: number
}

export type DragMarquee = {
  type: "marquee"
  pointerId: number
  startX: number
  startY: number
}

export type OrigChildState = {
  x: number
  y: number
  width: number
  height: number
  vectorNetwork: VectorNetwork | null
}

export type DragResize = {
  type: "resize"
  pointerId: number
  cursor: string
  handle: HandlePosition
  startX: number
  startY: number
  origRect: Rect
  nodeId: string
  origVectorNetwork: VectorNetwork | null
  origChildren: Map<string, OrigChildState> | null
}

export type DragRotate = {
  type: "rotate"
  pointerId: number
  cursor: string
  nodeId: string
  centerX: number
  centerY: number
  startAngle: number
  origRotation: number
}

export type DragState =
  DragMove | DragPan | DragMarquee | DragResize | DragRotate

export const MOVE_DRAG_START_THRESHOLD_PX = 3
