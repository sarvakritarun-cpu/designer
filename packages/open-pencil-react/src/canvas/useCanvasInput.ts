import { useEffect, useMemo, useRef, useState, type RefObject } from "react"

import { useEditor } from "../editor/context"
import { createClickCounter } from "../shared/input/click-count"
import {
  handleDrawMove,
  handleDrawUp,
  startShapeDraw,
  startTextTool,
  toolCursor,
} from "../shared/input/draw"
import { getPointerCoords } from "../shared/input/geometry"
import {
  createHitTestFns,
  resolveHit,
  updateHoveredNode,
} from "../shared/input/hit-test"
import { handleMarqueeMove } from "../shared/input/marquee"
import {
  createSelectionMoveDrag,
  handleMoveMove,
  handleMoveUp,
  selectionIsLocked,
} from "../shared/input/move"
import {
  cancelPen,
  commitOpenPen,
  handlePenDragMove,
  handlePenUp,
  startPenInput,
  updatePenHover,
} from "../shared/input/pen"
import {
  commitResizePreview,
  applyResize,
  tryStartResize,
} from "../shared/input/resize"
import {
  commitRotationPreview,
  handleRotateMove,
  tryStartRotation,
} from "../shared/input/rotation"
import { createTextEditInput, handleTextSelectMove } from "./text-edit/input"
import { getTransformCursor } from "../shared/input/transform-hover"
import type { DragPan, DragState } from "../shared/input/types"
import { createWheelPanZoom } from "../shared/input/wheel"
import type { UseCanvasInputOptions, UseCanvasInputReturn } from "./types"

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  )
}

function shouldStartPan(
  event: PointerEvent,
  activeTool: string,
  spaceHeld: boolean
) {
  return event.button === 1 || activeTool === "HAND" || spaceHeld
}

function startPanDrag(
  event: PointerEvent,
  editorPanX: number,
  editorPanY: number
): DragPan {
  return {
    type: "pan",
    pointerId: event.pointerId,
    startScreenX: event.clientX,
    startScreenY: event.clientY,
    startPanX: editorPanX,
    startPanY: editorPanY,
  }
}

function setCanvasCursor(
  canvas: HTMLCanvasElement,
  drag: DragState | null,
  activeTool: string,
  spaceHeld: boolean,
  cursorOverride: string | null
) {
  if (drag?.type === "resize" || drag?.type === "rotate") {
    canvas.style.cursor = drag.cursor
  } else if (drag?.type === "pan") {
    canvas.style.cursor = "grabbing"
  } else if (drag?.type === "draw" || drag?.type === "pen-drag") {
    canvas.style.cursor = "crosshair"
  } else if (drag?.type === "text-select") {
    canvas.style.cursor = "text"
  } else if (activeTool === "HAND" || spaceHeld) {
    canvas.style.cursor = "grab"
  } else if (cursorOverride) {
    canvas.style.cursor = cursorOverride
  } else if (toolCursor(activeTool)) {
    canvas.style.cursor = toolCursor(activeTool) ?? ""
  } else {
    canvas.style.cursor = ""
  }
}

export function useCanvasInput(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  options?: UseCanvasInputOptions
): UseCanvasInputReturn {
  const editor = useEditor()
  const optionsRef = useRef(options)
  const dragRef = useRef<DragState | null>(null)
  const cursorOverrideRef = useRef<string | null>(null)
  const spaceHeldRef = useRef(false)
  const clickCounterRef = useRef(createClickCounter())
  const selectedIdsBeforeClickSequenceRef = useRef<ReadonlySet<string>>(
    new Set()
  )
  const [isPanning, setIsPanning] = useState(false)
  const [cursor, setCursor] = useState<{
    canvasX: number | null
    canvasY: number | null
  }>({ canvasX: null, canvasY: null })

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || optionsRef.current?.enabled === false) {
      return undefined
    }

    const targetCanvas = canvas
    const wheel = createWheelPanZoom(editor)

    function currentHitTests() {
      return createHitTestFns(editor, {
        hitTestSectionTitle: optionsRef.current?.hitTestSectionTitle,
        hitTestComponentLabel: optionsRef.current?.hitTestComponentLabel,
        hitTestFrameTitle: optionsRef.current?.hitTestFrameTitle,
      })
    }

    function updateCursorStyle() {
      setCanvasCursor(
        targetCanvas,
        dragRef.current,
        editor.state.activeTool,
        spaceHeldRef.current,
        cursorOverrideRef.current
      )
    }

    function setDrag(drag: DragState | null) {
      dragRef.current = drag
      if (drag) {
        cursorOverrideRef.current = null
      }
      setIsPanning(drag?.type === "pan")
      updateCursorStyle()
    }

    const textInput = createTextEditInput({
      editor,
      canvas: targetCanvas,
      hitTests: currentHitTests,
      getClickCount: clickCounterRef.current.getClickCount,
      wasSelectedBeforeClickSequence: (id) =>
        selectedIdsBeforeClickSequenceRef.current.has(id),
      setDrag,
    })

    function capturePointer(event: PointerEvent) {
      if (!targetCanvas.hasPointerCapture(event.pointerId)) {
        targetCanvas.setPointerCapture(event.pointerId)
      }
    }

    function releasePointer(event: PointerEvent) {
      if (targetCanvas.hasPointerCapture(event.pointerId)) {
        targetCanvas.releasePointerCapture(event.pointerId)
      }
    }

    function handleSelectPointerDown(
      event: PointerEvent,
      cx: number,
      cy: number,
      sx: number,
      sy: number
    ) {
      const rotationDrag = tryStartRotation(cx, cy, event.pointerId, editor)
      if (rotationDrag) {
        event.preventDefault()
        setDrag(rotationDrag)
        capturePointer(event)
        return
      }

      const resizeDrag = tryStartResize(cx, cy, event.pointerId, editor)
      if (resizeDrag) {
        event.preventDefault()
        setDrag(resizeDrag)
        capturePointer(event)
        return
      }

      const hit = resolveHit(cx, cy, editor, currentHitTests())

      if (!hit) {
        if (!editor.state.enteredContainerId) {
          editor.clearSelection()
          setDrag({
            type: "marquee",
            pointerId: event.pointerId,
            startX: cx,
            startY: cy,
          })
          capturePointer(event)
        }
        return
      }

      if (!editor.state.selectedIds.has(hit.id) && !event.shiftKey) {
        editor.select([hit.id])
      } else if (event.shiftKey) {
        editor.select([hit.id], true)
      }

      if (selectionIsLocked(editor)) {
        return
      }

      setDrag(createSelectionMoveDrag(cx, cy, sx, sy, editor, event.altKey))
      capturePointer(event)
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.button !== 0 && event.button !== 1) {
        return
      }

      editor.setHoveredNode(null)
      const { sx, sy, cx, cy } = getPointerCoords(event, targetCanvas, editor)
      const selectedIdsBeforePointerDown = new Set(editor.state.selectedIds)
      const clickCount = clickCounterRef.current.recordClick(sx, sy)
      if (clickCount === 1) {
        selectedIdsBeforeClickSequenceRef.current = selectedIdsBeforePointerDown
      }

      if (!editor.state.editingTextId) {
        targetCanvas.focus()
      }

      const handledTextEditClick =
        event.button === 0 &&
        editor.state.editingTextId &&
        textInput.handleTextEditClick(cx, cy, event.shiftKey, event.pointerId)

      if (handledTextEditClick) {
        event.preventDefault()
        if (dragRef.current?.type === "text-select") {
          capturePointer(event)
        }
        return
      }

      if (
        shouldStartPan(event, editor.state.activeTool, spaceHeldRef.current)
      ) {
        event.preventDefault()
        setDrag(startPanDrag(event, editor.state.panX, editor.state.panY))
        capturePointer(event)
        return
      }

      if (event.button !== 0 || editor.state.activeTool !== "SELECT") {
        if (event.button !== 0) {
          return
        }

        if (editor.state.activeTool === "TEXT") {
          event.preventDefault()
          startTextTool(cx, cy, editor)
          updateCursorStyle()
          return
        }

        if (editor.state.activeTool === "PEN") {
          const penDrag = startPenInput(event, cx, cy, editor)
          if (penDrag) {
            event.preventDefault()
            cursorOverrideRef.current = "crosshair"
            setDrag(penDrag)
            capturePointer(event)
          }
          return
        }

        const drawDrag = startShapeDraw(cx, cy, event.pointerId, editor)
        if (drawDrag) {
          event.preventDefault()
          setDrag(drawDrag)
          capturePointer(event)
        }
        return
      }

      handleSelectPointerDown(event, cx, cy, sx, sy)
    }

    function handlePointerMove(event: PointerEvent) {
      const { sx, sy, cx, cy } = getPointerCoords(event, targetCanvas, editor)
      setCursor({ canvasX: cx, canvasY: cy })
      optionsRef.current?.onCursorMove?.(cx, cy)

      const drag = dragRef.current
      if (!drag) {
        if (editor.state.activeTool === "SELECT") {
          cursorOverrideRef.current = getTransformCursor(cx, cy, editor)
          updateHoveredNode(cx, cy, editor, currentHitTests())
        } else if (editor.state.activeTool === "PEN") {
          updatePenHover(cx, cy, editor)
          cursorOverrideRef.current = "crosshair"
        } else {
          cursorOverrideRef.current = toolCursor(editor.state.activeTool)
        }
        updateCursorStyle()
        return
      }

      event.preventDefault()

      if (drag.type === "pan" && drag.pointerId === event.pointerId) {
        editor.pan(
          event.clientX -
            drag.startScreenX +
            drag.startPanX -
            editor.state.panX,
          event.clientY - drag.startScreenY + drag.startPanY - editor.state.panY
        )
        return
      }

      if (drag.type === "move") {
        handleMoveMove(drag, cx, cy, sx, sy, editor)
        return
      }

      if (drag.type === "resize" && drag.pointerId === event.pointerId) {
        applyResize(drag, cx, cy, event.shiftKey, editor)
        return
      }

      if (drag.type === "rotate" && drag.pointerId === event.pointerId) {
        handleRotateMove(drag, cx, cy, event.shiftKey, editor)
        return
      }

      if (drag.type === "draw" && drag.pointerId === event.pointerId) {
        handleDrawMove(drag, cx, cy, event.shiftKey, editor)
        return
      }

      if (drag.type === "pen-drag" && drag.pointerId === event.pointerId) {
        handlePenDragMove(drag, cx, cy, spaceHeldRef.current, event, editor)
        return
      }

      if (drag.type === "text-select" && drag.pointerId === event.pointerId) {
        handleTextSelectMove(editor, cx, cy)
        return
      }

      if (drag.type === "marquee" && drag.pointerId === event.pointerId) {
        handleMarqueeMove(drag, cx, cy, editor)
      }
    }

    function stopDrag(event: PointerEvent) {
      const drag = dragRef.current
      if (!drag) {
        return
      }

      if (
        (drag.type === "pan" ||
          drag.type === "marquee" ||
          drag.type === "resize" ||
          drag.type === "rotate" ||
          drag.type === "draw" ||
          drag.type === "pen-drag" ||
          drag.type === "text-select") &&
        drag.pointerId !== event.pointerId
      ) {
        return
      }

      if (drag.type === "move") {
        handleMoveUp(drag, editor)
      } else if (drag.type === "marquee") {
        editor.setMarquee(null)
      } else if (drag.type === "resize") {
        commitResizePreview(drag, editor)
      } else if (drag.type === "rotate") {
        commitRotationPreview(drag, editor)
      } else if (drag.type === "draw") {
        handleDrawUp(drag, editor)
      } else if (drag.type === "pen-drag") {
        handlePenUp(editor)
      }

      releasePointer(event)
      cursorOverrideRef.current = null
      setDrag(null)
    }

    function handleWheel(event: WheelEvent) {
      event.preventDefault()
      wheel.handleWheel(event, targetCanvas)
    }

    function handleMouseLeave() {
      if (!dragRef.current) {
        cursorOverrideRef.current = null
        updateCursorStyle()
        editor.setHoveredNode(null)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (isEditableTarget(event.target)) {
        return
      }

      if (event.code === "Space") {
        event.preventDefault()
        spaceHeldRef.current = true
        updateCursorStyle()
        return
      }

      if (event.code === "Enter" && commitOpenPen(editor)) {
        event.preventDefault()
        cursorOverrideRef.current = null
        setDrag(null)
        return
      }

      if (event.code === "Escape" && cancelPen(editor)) {
        event.preventDefault()
        cursorOverrideRef.current = null
        setDrag(null)
      }
    }

    function handleKeyUp(event: KeyboardEvent) {
      if (event.code !== "Space") {
        return
      }
      spaceHeldRef.current = false
      updateCursorStyle()
    }

    targetCanvas.addEventListener("pointerdown", handlePointerDown)
    targetCanvas.addEventListener("pointermove", handlePointerMove)
    targetCanvas.addEventListener("pointerup", stopDrag)
    targetCanvas.addEventListener("pointercancel", stopDrag)
    targetCanvas.addEventListener("dblclick", textInput.onDoubleClick)
    targetCanvas.addEventListener("mouseleave", handleMouseLeave)
    targetCanvas.addEventListener("wheel", handleWheel, { passive: false })
    window.addEventListener("pointerup", stopDrag)
    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("keyup", handleKeyUp)

    return () => {
      targetCanvas.removeEventListener("pointerdown", handlePointerDown)
      targetCanvas.removeEventListener("pointermove", handlePointerMove)
      targetCanvas.removeEventListener("pointerup", stopDrag)
      targetCanvas.removeEventListener("pointercancel", stopDrag)
      targetCanvas.removeEventListener("dblclick", textInput.onDoubleClick)
      targetCanvas.removeEventListener("mouseleave", handleMouseLeave)
      targetCanvas.removeEventListener("wheel", handleWheel)
      window.removeEventListener("pointerup", stopDrag)
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("keyup", handleKeyUp)
      wheel.cancel()
      targetCanvas.style.cursor = ""
      setIsPanning(false)
    }
  }, [canvasRef, editor])

  return useMemo(
    () => ({
      isPanning,
      cursorCanvasX: cursor.canvasX,
      cursorCanvasY: cursor.canvasY,
    }),
    [cursor.canvasX, cursor.canvasY, isPanning]
  )
}
