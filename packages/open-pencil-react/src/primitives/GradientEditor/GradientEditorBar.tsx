import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react"

import { useGradientEditorContext } from "./context"

export type GradientEditorBarRenderProps = {
  actions: {
    stopPointerDown: (index: number, event: PointerEvent<HTMLElement>) => void
  }
  activeStopIndex: number
  barBackground: string
  draggingIndex: number | null
}

export type GradientEditorBarProps = {
  children: (props: GradientEditorBarRenderProps) => ReactNode
  className?: string
  style?: CSSProperties
}

export function GradientEditorBar({
  children,
  className,
  style,
}: GradientEditorBarProps) {
  const { actions, activeStopIndex, barBackground } =
    useGradientEditorContext("GradientEditorBar")
  const barRef = useRef<HTMLDivElement | null>(null)
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)

  function stopPointerDown(index: number, event: PointerEvent<HTMLElement>) {
    actions.selectStop(index)
    setDraggingIndex(index)
    barRef.current?.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const element = barRef.current
    if (
      !element ||
      draggingIndex === null ||
      !element.hasPointerCapture(event.pointerId)
    ) {
      return
    }
    const rect = element.getBoundingClientRect()
    const position = (event.clientX - rect.left) / rect.width
    actions.dragStop(draggingIndex, position)
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (barRef.current?.hasPointerCapture(event.pointerId)) {
      barRef.current.releasePointerCapture(event.pointerId)
    }
    setDraggingIndex(null)
  }

  return (
    <div
      className={className}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      ref={barRef}
      style={{ background: barBackground, ...style }}
    >
      {children({
        actions: { stopPointerDown },
        activeStopIndex,
        barBackground,
        draggingIndex,
      })}
    </div>
  )
}
