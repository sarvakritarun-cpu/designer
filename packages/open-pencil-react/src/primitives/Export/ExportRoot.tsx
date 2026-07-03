import { type ReactNode } from "react"

import { useExport } from "../../document"
import { ExportContext } from "./context"

export type ExportRenderProps = ReturnType<typeof useExport>

export type ExportRootProps = {
  children: (props: ExportRenderProps) => ReactNode
}

export function ExportRoot({ children }: ExportRootProps) {
  const state = useExport()

  return (
    <ExportContext.Provider value={state}>
      {children(state)}
    </ExportContext.Provider>
  )
}
