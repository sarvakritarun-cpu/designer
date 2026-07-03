import { useMemo, useRef } from "react"

import { useCanvasClipboard } from "./clipboard"
import { useCanvasDrop } from "./drop"
import { useTextEdit } from "./text-edit"
import { useCanvas } from "./useCanvas"
import { useCanvasInput } from "./useCanvasInput"
import type { CanvasRootProps } from "./types"

export function CanvasRoot({
  input = true,
  children,
  ...canvasOptions
}: CanvasRootProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const canvas = useCanvas(canvasRef, canvasOptions)
  const inputOptions = useMemo(
    () => ({
      enabled: input,
      hitTestSectionTitle: canvas.hitTestSectionTitle,
      hitTestComponentLabel: canvas.hitTestComponentLabel,
      hitTestFrameTitle: canvas.hitTestFrameTitle,
    }),
    [
      canvas.hitTestComponentLabel,
      canvas.hitTestFrameTitle,
      canvas.hitTestSectionTitle,
      input,
    ]
  )
  const inputState = useCanvasInput(canvasRef, inputOptions)
  useTextEdit(canvasRef, { enabled: input })
  useCanvasClipboard(canvasRef, {
    enabled: input,
    getPastePosition: () =>
      inputState.cursorCanvasX !== null && inputState.cursorCanvasY !== null
        ? { x: inputState.cursorCanvasX, y: inputState.cursorCanvasY }
        : null,
  })
  const dropState = useCanvasDrop(canvasRef, { enabled: input })

  const renderProps = useMemo(
    () => ({
      canvasRef,
      ...canvas,
      ...inputState,
      ...dropState,
    }),
    [canvas, dropState, inputState]
  )

  // Render props intentionally receive the canvas ref so consumers can attach it.
  // eslint-disable-next-line react-hooks/refs
  return children(renderProps)
}
