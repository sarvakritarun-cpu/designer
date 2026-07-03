import type { Tool } from "@open-pencil/core/editor"
import type { NodeType, VectorNetwork } from "@open-pencil/core/scene-graph"
import type { Rect, Vector } from "@open-pencil/core/types"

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
  snappedDx?: number
  snappedDy?: number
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

export type DragDraw = {
  type: "draw"
  pointerId: number
  startX: number
  startY: number
  nodeId: string
}

export type DragTextSelect = {
  type: "text-select"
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

export type DragPen = {
  type: "pen-drag"
  pointerId: number
  startX: number
  startY: number
  modifierMode: "default" | "continuous" | "independent"
  frozenOppositeTangent: Vector | null
  spaceDown: boolean
  spaceStartX: number
  spaceStartY: number
  knotStartX: number
  knotStartY: number
}

export type DragState =
  | DragMove
  | DragPan
  | DragMarquee
  | DragResize
  | DragRotate
  | DragDraw
  | DragPen
  | DragTextSelect

export const MOVE_DRAG_START_THRESHOLD_PX = 3

export const TOOL_TO_NODE: Partial<Record<Tool, NodeType>> = {
  FRAME: "FRAME",
  SECTION: "SECTION",
  RECTANGLE: "RECTANGLE",
  ELLIPSE: "ELLIPSE",
  LINE: "LINE",
  POLYGON: "POLYGON",
  STAR: "STAR",
  TEXT: "TEXT",
}
