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
  removalPending: boolean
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
  const draggingIndexRef = useRef<number | null>(null)
  const removalPendingRef = useRef(false)
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null)
  const [removalPending, setRemovalPending] = useState(false)

  function stopPointerDown(index: number, event: PointerEvent<HTMLElement>) {
    event.preventDefault()
    event.stopPropagation()
    actions.beginStopDrag(index)
    draggingIndexRef.current = index
    setDraggingIndex(index)
    barRef.current?.setPointerCapture(event.pointerId)
  }

  function pointerPosition(event: PointerEvent<HTMLDivElement>) {
    const element = barRef.current
    if (!element) {
      return null
    }
    const rect = element.getBoundingClientRect()
    return {
      position: (event.clientX - rect.left) / rect.width,
      remove: Math.abs(event.clientY - (rect.top + rect.height / 2)) > 32,
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const element = barRef.current
    if (
      !element ||
      draggingIndexRef.current === null ||
      !element.hasPointerCapture(event.pointerId)
    ) {
      return
    }
    const pointer = pointerPosition(event)
    if (!pointer) {
      return
    }
    setRemovalPending(pointer.remove)
    removalPendingRef.current = pointer.remove
    actions.dragStop(draggingIndexRef.current, pointer.position)
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (draggingIndexRef.current !== null) {
      actions.endStopDrag(draggingIndexRef.current, removalPendingRef.current)
    }
    if (barRef.current?.hasPointerCapture(event.pointerId)) {
      barRef.current.releasePointerCapture(event.pointerId)
    }
    draggingIndexRef.current = null
    removalPendingRef.current = false
    setDraggingIndex(null)
    setRemovalPending(false)
  }

  function onPointerCancel(event: PointerEvent<HTMLDivElement>) {
    actions.cancelStopDrag()
    if (barRef.current?.hasPointerCapture(event.pointerId)) {
      barRef.current.releasePointerCapture(event.pointerId)
    }
    draggingIndexRef.current = null
    removalPendingRef.current = false
    setDraggingIndex(null)
    setRemovalPending(false)
  }

  function onTrackPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) {
      return
    }
    const pointer = pointerPosition(event)
    if (pointer) {
      actions.addStopAt(pointer.position)
    }
  }

  return (
    <div
      className={className}
      onPointerCancel={onPointerCancel}
      onPointerDown={onTrackPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      ref={barRef}
      style={{ background: barBackground, ...style }}
    >
      {/* The render prop intentionally exposes pointer actions backed by refs. */}
      {/* eslint-disable-next-line react-hooks/refs */}
      {children({
        actions: { stopPointerDown },
        activeStopIndex,
        barBackground,
        draggingIndex,
        removalPending,
      })}
    </div>
  )
}
