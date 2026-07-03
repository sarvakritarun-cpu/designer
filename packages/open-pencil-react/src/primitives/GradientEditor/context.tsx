import { createContext, useContext } from "react"

import type { useGradientStops } from "./useGradientStops"

export type GradientEditorContextValue = ReturnType<typeof useGradientStops>

export const GradientEditorContext =
  createContext<GradientEditorContextValue | null>(null)

export function useGradientEditorContext(component: string) {
  const context = useContext(GradientEditorContext)
  if (!context) {
    throw new Error(`${component} must be used inside GradientEditorRoot`)
  }
  return context
}
