import type { ReactNode } from "react"

import type { Fill } from "@open-pencil/core/scene-graph"

import { GradientEditorContext } from "./context"
import { useGradientStops } from "./useGradientStops"

export type GradientEditorRenderProps = ReturnType<typeof useGradientStops>

export type GradientEditorRootProps = {
  children: (props: GradientEditorRenderProps) => ReactNode
  fill: Fill
  onUpdate: (fill: Fill) => void
}

export function GradientEditorRoot({
  children,
  fill,
  onUpdate,
}: GradientEditorRootProps) {
  const state = useGradientStops(fill, onUpdate)

  return (
    <GradientEditorContext.Provider value={state}>
      {children(state)}
    </GradientEditorContext.Provider>
  )
}
