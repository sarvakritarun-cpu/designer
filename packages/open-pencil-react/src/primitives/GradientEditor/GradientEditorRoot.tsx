import type { ReactNode } from "react"

import type { Fill } from "@open-pencil/core/scene-graph"

import { GradientEditorContext } from "./context"
import { useGradientStops } from "./useGradientStops"

export type GradientEditorRenderProps = ReturnType<typeof useGradientStops>

export type GradientEditorRootProps = {
  children: (props: GradientEditorRenderProps) => ReactNode
  fill: Fill
  onCommit?: (fill: Fill, previousFill: Fill, label: string) => void
  onPreview?: (fill: Fill) => void
  onUpdate: (fill: Fill) => void
}

export function GradientEditorRoot({
  children,
  fill,
  onCommit,
  onPreview,
  onUpdate,
}: GradientEditorRootProps) {
  const state = useGradientStops(fill, onUpdate, { onCommit, onPreview })

  return (
    <GradientEditorContext.Provider value={state}>
      {children(state)}
    </GradientEditorContext.Provider>
  )
}
