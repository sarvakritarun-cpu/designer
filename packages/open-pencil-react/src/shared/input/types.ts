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

export type DragState = DragMove | DragPan | DragMarquee

export const MOVE_DRAG_START_THRESHOLD_PX = 3
