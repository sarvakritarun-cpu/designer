import { useMemo, type ReactNode } from "react"

import type { ExportFormatId } from "../../document"
import { useExportContext } from "./context"

export type ExportFormatItemActions = {
  select: () => void
}

export type ExportFormatItemRenderProps = {
  actions: ExportFormatItemActions
  active: boolean
  format: ExportFormatId
  supportsScale: boolean
}

export type ExportFormatItemProps = {
  children: (props: ExportFormatItemRenderProps) => ReactNode
  format: ExportFormatId
  index: number
}

export function ExportFormatItem({
  children,
  format,
  index,
}: ExportFormatItemProps) {
  const context = useExportContext()
  const active = context.activeSettings[index]?.format === format
  const supportsScale = context.formatSupportsScale(format)
  const actions = useMemo<ExportFormatItemActions>(
    () => ({
      select: () => context.updateFormat(index, format),
    }),
    [context, format, index]
  )

  return children({ actions, active, format, supportsScale })
}
