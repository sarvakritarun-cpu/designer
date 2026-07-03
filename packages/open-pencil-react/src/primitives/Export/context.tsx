import { createContext, useContext } from "react"

import type { ExportState } from "../../document"

export type ExportContextValue = ExportState

export const ExportContext = createContext<ExportContextValue | null>(null)

export function useExportContext() {
  const context = useContext(ExportContext)
  if (!context) {
    throw new Error(
      "[open-pencil-react] useExportContext() called outside <ExportRoot>"
    )
  }
  return context
}
