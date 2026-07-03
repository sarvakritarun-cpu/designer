import { createContext, useContext } from "react"

import type { useVariablesEditor } from "../../variables"

export type VariablesContextValue = ReturnType<typeof useVariablesEditor>

export const VariablesContext = createContext<VariablesContextValue | null>(
  null
)

export function useVariablesContext() {
  const context = useContext(VariablesContext)
  if (!context) {
    throw new Error(
      "[open-pencil-react] useVariablesContext() called outside <VariablesRoot>"
    )
  }
  return context
}
