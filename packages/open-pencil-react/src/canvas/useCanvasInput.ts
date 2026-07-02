import { useEffect, useMemo, useState, type RefObject } from "react"

import type { Editor } from "@open-pencil/core/editor"

import { useEditor } from "../editor/context"
import type { UseCanvasInputOptions, UseCanvasInputReturn } from "./types"

type PanDrag = {
  pointerId: number
  lastScreenX: number
  lastScreenY: number
}

function getPointerCoords(
  event: PointerEvent | WheelEvent,
  canvas: HTMLCanvasElement,
  editor: Editor
) {
  const rect = canvas.getBoundingClientRect()
  const sx = event.clientX - rect.left
  const sy = event.clientY - rect.top
  const { x: cx, y: cy } = editor.screenToCanvas(sx, sy)

  return { sx, sy, cx, cy }
}

function shouldStartPan(event: PointerEvent, activeTool: string) {
  return event.button === 1 || activeTool === "HAND" || event.altKey
}

export function useCanvasInput(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  options?: UseCanvasInputOptions
): UseCanvasInputReturn {
  const editor = useEditor()
  const [isPanning, setIsPanning] = useState(false)
  const [cursor, setCursor] = useState<{
    canvasX: number | null
    canvasY: number | null
  }>({ canvasX: null, canvasY: null })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || options?.enabled === false) {
      return undefined
    }
    const targetCanvas = canvas

    let panDrag: PanDrag | null = null

    function selectAt(event: PointerEvent) {
      const currentCanvas = canvasRef.current
      if (!currentCanvas) {
        return
      }

      const { cx, cy } = getPointerCoords(event, currentCanvas, editor)
      const hit = editor.graph.hitTestDeep(cx, cy, editor.state.currentPageId)

      if (!hit) {
        editor.clearSelection()
        return
      }

      editor.select([hit.id], event.shiftKey)
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.button !== 0 && event.button !== 1) {
        return
      }

      targetCanvas.focus()

      if (shouldStartPan(event, editor.state.activeTool)) {
        event.preventDefault()
        panDrag = {
          pointerId: event.pointerId,
          lastScreenX: event.clientX,
          lastScreenY: event.clientY,
        }
        setIsPanning(true)
        targetCanvas.setPointerCapture(event.pointerId)
        return
      }

      if (event.button === 0) {
        selectAt(event)
      }
    }

    function handlePointerMove(event: PointerEvent) {
      const currentCanvas = canvasRef.current
      if (!currentCanvas) {
        return
      }

      const { cx, cy } = getPointerCoords(event, currentCanvas, editor)
      setCursor({ canvasX: cx, canvasY: cy })
      options?.onCursorMove?.(cx, cy)

      if (!panDrag || panDrag.pointerId !== event.pointerId) {
        return
      }

      event.preventDefault()
      editor.pan(
        event.clientX - panDrag.lastScreenX,
        event.clientY - panDrag.lastScreenY
      )
      panDrag = {
        pointerId: event.pointerId,
        lastScreenX: event.clientX,
        lastScreenY: event.clientY,
      }
    }

    function stopPan(event: PointerEvent) {
      if (!panDrag || panDrag.pointerId !== event.pointerId) {
        return
      }

      if (targetCanvas.hasPointerCapture(event.pointerId)) {
        targetCanvas.releasePointerCapture(event.pointerId)
      }
      panDrag = null
      setIsPanning(false)
    }

    function handleWheel(event: WheelEvent) {
      const currentCanvas = canvasRef.current
      if (!currentCanvas) {
        return
      }

      event.preventDefault()
      const { sx, sy } = getPointerCoords(event, currentCanvas, editor)
      editor.applyZoom(event.deltaY, sx, sy)
    }

    targetCanvas.addEventListener("pointerdown", handlePointerDown)
    targetCanvas.addEventListener("pointermove", handlePointerMove)
    targetCanvas.addEventListener("pointerup", stopPan)
    targetCanvas.addEventListener("pointercancel", stopPan)
    targetCanvas.addEventListener("wheel", handleWheel, { passive: false })

    return () => {
      targetCanvas.removeEventListener("pointerdown", handlePointerDown)
      targetCanvas.removeEventListener("pointermove", handlePointerMove)
      targetCanvas.removeEventListener("pointerup", stopPan)
      targetCanvas.removeEventListener("pointercancel", stopPan)
      targetCanvas.removeEventListener("wheel", handleWheel)
      setIsPanning(false)
    }
  }, [canvasRef, editor, options])

  return useMemo(
    () => ({
      isPanning,
      cursorCanvasX: cursor.canvasX,
      cursorCanvasY: cursor.canvasY,
    }),
    [cursor.canvasX, cursor.canvasY, isPanning]
  )
}
