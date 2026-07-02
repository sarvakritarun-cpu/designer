import { useMemo, useRef } from "react"

import { useCanvas } from "./useCanvas"
import { useCanvasInput } from "./useCanvasInput"
import type { CanvasRootProps } from "./types"

export function CanvasRoot({
  input = true,
  children,
  ...canvasOptions
}: CanvasRootProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const inputOptions = useMemo(() => ({ enabled: input }), [input])
  const canvas = useCanvas(canvasRef, canvasOptions)
  const inputState = useCanvasInput(canvasRef, inputOptions)

  const renderProps = useMemo(
    () => ({
      canvasRef,
      ...canvas,
      ...inputState,
    }),
    [canvas, inputState]
  )

  // Render props intentionally receive the canvas ref so consumers can attach it.
  // eslint-disable-next-line react-hooks/refs
  return children(renderProps)
}
