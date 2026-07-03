import type { ReactNode } from "react"

import { useGradientEditorContext } from "./context"
import type { GradientStop } from "./useGradientStops"

export type GradientEditorStopActions = {
  remove: () => void
  select: () => void
  updateColor: (hex: string) => void
  updateOpacity: (opacity: number) => void
  updatePosition: (position: number) => void
}

export type GradientEditorStopRenderProps = {
  actions: GradientEditorStopActions
  active: boolean
  canRemove: boolean
  index: number
  stop: GradientStop | null
}

export type GradientEditorStopProps = {
  children: (props: GradientEditorStopRenderProps) => ReactNode
  index: number
}

export function GradientEditorStop({
  children,
  index,
}: GradientEditorStopProps) {
  const { actions, activeStopIndex, stops } =
    useGradientEditorContext("GradientEditorStop")
  const stop = stops[index] ?? null

  return children({
    actions: {
      remove: () => actions.removeStop(index),
      select: () => actions.selectStop(index),
      updateColor: (hex) => actions.updateStopColor(index, hex),
      updateOpacity: (opacity) => actions.updateStopOpacity(index, opacity),
      updatePosition: (position) => actions.updateStopPosition(index, position),
    },
    active: activeStopIndex === index,
    canRemove: stops.length > 2,
    index,
    stop,
  })
}
