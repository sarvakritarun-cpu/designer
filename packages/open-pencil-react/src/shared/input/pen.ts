import { PEN_CLOSE_THRESHOLD } from "@open-pencil/core/constants"
import type { Editor } from "@open-pencil/core/editor"
import type { Vector } from "@open-pencil/core/types"

import type { DragPen } from "./types"

type PenState = NonNullable<Editor["state"]["penState"]>
type PenModifierMode = DragPen["modifierMode"]

export function createPenDrag(
  startX: number,
  startY: number,
  pointerId: number
): DragPen {
  return {
    type: "pen-drag",
    pointerId,
    startX,
    startY,
    modifierMode: "default",
    frozenOppositeTangent: null,
    spaceDown: false,
    spaceStartX: 0,
    spaceStartY: 0,
    knotStartX: startX,
    knotStartY: startY,
  }
}

function firstVertexIsClose(cx: number, cy: number, penState: PenState) {
  if (penState.vertices.length <= 2) {
    return false
  }

  const first = penState.vertices[0]
  return Math.hypot(cx - first.x, cy - first.y) < PEN_CLOSE_THRESHOLD
}

export function startPenInput(
  event: Pick<PointerEvent, "pointerId">,
  cx: number,
  cy: number,
  editor: Editor
): DragPen | null {
  editor.state.penCursorX = null
  editor.state.penCursorY = null

  if (editor.state.nodeEditState) {
    return null
  }

  const penState = editor.state.penState
  if (penState && firstVertexIsClose(cx, cy, penState)) {
    const first = penState.vertices[0]
    editor.penSetPendingClose(true)
    editor.penSetClosingToFirst(true)
    return createPenDrag(first.x, first.y, event.pointerId)
  }

  editor.penSetPendingClose(false)
  editor.penAddVertex(cx, cy)

  return createPenDrag(cx, cy, event.pointerId)
}

export function updatePenHover(cx: number, cy: number, editor: Editor) {
  if (editor.state.activeTool !== "PEN" || !editor.state.penState) {
    return false
  }

  editor.state.penCursorX = cx
  editor.state.penCursorY = cy

  if (editor.state.penState.vertices.length > 2) {
    editor.penSetClosingToFirst(
      firstVertexIsClose(cx, cy, editor.state.penState)
    )
  }

  editor.requestRepaint()
  return true
}

function getPenAnchor(penState: PenState): Vector {
  const isClosing = !!penState.pendingClose && penState.vertices.length > 2
  const anchorIndex = isClosing ? 0 : penState.vertices.length - 1
  return penState.vertices[anchorIndex]
}

function handleSpaceDrag(
  drag: DragPen,
  cx: number,
  cy: number,
  isSpace: boolean,
  anchor: Vector,
  editor: Editor
) {
  if (!isSpace) {
    return false
  }

  if (!drag.spaceDown) {
    drag.spaceDown = true
    drag.spaceStartX = cx
    drag.spaceStartY = cy
    drag.knotStartX = anchor.x
    drag.knotStartY = anchor.y
  }

  const dx = cx - drag.spaceStartX
  const dy = cy - drag.spaceStartY
  editor.penSetKnotPosition(drag.knotStartX + dx, drag.knotStartY + dy)

  return true
}

function applySpaceDragOffset(drag: DragPen, anchor: Vector) {
  if (!drag.spaceDown) {
    return
  }

  drag.spaceDown = false
  drag.startX += anchor.x - drag.knotStartX
  drag.startY += anchor.y - drag.knotStartY
}

function getClosingOpposite(penState: PenState): Vector | null {
  const firstSegment = penState.segments[0]
  if (!penState.pendingClose || !firstSegment) {
    return null
  }

  if (firstSegment.start === 0) {
    return firstSegment.tangentStart
  }
  if (firstSegment.end === 0) {
    return firstSegment.tangentEnd
  }

  return null
}

function getModifierMode(
  event: Pick<MouseEvent, "altKey" | "ctrlKey" | "metaKey">
): PenModifierMode {
  if (event.metaKey || event.ctrlKey) {
    return "continuous"
  }
  if (event.altKey) {
    return "independent"
  }
  return "default"
}

function freezeOppositeTangent(
  penState: PenState,
  closingOpposite: Vector | null
): Vector {
  const lastSegment = penState.segments[penState.segments.length - 1]
  if (closingOpposite) {
    return { ...closingOpposite }
  }
  return { ...(lastSegment?.tangentEnd ?? { x: 0, y: 0 }) }
}

function updateModifierMode(
  drag: DragPen,
  mode: PenModifierMode,
  penState: PenState
) {
  if (mode === drag.modifierMode) {
    return
  }

  if (mode === "default") {
    drag.frozenOppositeTangent = null
  } else if (!drag.frozenOppositeTangent) {
    drag.frozenOppositeTangent = freezeOppositeTangent(
      penState,
      getClosingOpposite(penState)
    )
  }
  drag.modifierMode = mode
}

function applyPenDragTangent(
  editor: Editor,
  penState: PenState,
  drag: DragPen,
  tx: number,
  ty: number,
  mode: PenModifierMode,
  closingOpposite: Vector | null
) {
  if (mode === "continuous") {
    editor.penSetDragTangent(tx, ty, {
      keepOpposite: true,
      constrainToOpposite: true,
      oppositeTangent: drag.frozenOppositeTangent,
    })
    return
  }

  if (mode === "independent") {
    editor.penSetDragTangent(tx, ty, {
      keepOpposite: true,
      oppositeTangent: drag.frozenOppositeTangent,
    })
    return
  }

  const options = penState.pendingClose
    ? { keepOpposite: true, oppositeTangent: closingOpposite }
    : undefined
  editor.penSetDragTangent(tx, ty, options)
}

export function handlePenDragMove(
  drag: DragPen,
  cx: number,
  cy: number,
  isSpace: boolean,
  event: Pick<MouseEvent, "altKey" | "ctrlKey" | "metaKey">,
  editor: Editor
) {
  const penState = editor.state.penState
  if (!penState) {
    return
  }

  const anchor = getPenAnchor(penState)
  if (handleSpaceDrag(drag, cx, cy, isSpace, anchor, editor)) {
    return
  }

  applySpaceDragOffset(drag, anchor)

  const tx = cx - drag.startX
  const ty = cy - drag.startY
  if (Math.hypot(tx, ty) <= 2) {
    return
  }

  const mode = getModifierMode(event)
  updateModifierMode(drag, mode, penState)
  applyPenDragTangent(
    editor,
    penState,
    drag,
    tx,
    ty,
    mode,
    getClosingOpposite(penState)
  )
}

export function handlePenUp(editor: Editor) {
  if (editor.state.penState?.pendingClose) {
    editor.penCommit(true)
    return true
  }

  return false
}

export function commitOpenPen(editor: Editor) {
  const penState = editor.state.penState
  if (!penState) {
    return false
  }

  if (penState.vertices.length >= 2) {
    editor.penCommit(false)
  } else {
    editor.penCancel()
  }

  return true
}

export function cancelPen(editor: Editor) {
  if (!editor.state.penState) {
    return false
  }

  editor.penCancel()
  return true
}
