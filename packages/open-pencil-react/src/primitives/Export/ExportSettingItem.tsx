import { useMemo, type ReactNode } from "react"

import type { ExportFormatId, ExportSetting } from "../../document"
import { useExportContext } from "./context"

export type ExportSettingItemActions = {
  remove: () => void
  updateFormat: (format: ExportFormatId) => void
  updateScale: (scale: number) => void
}

export type ExportSettingItemRenderProps = {
  actions: ExportSettingItemActions
  index: number
  setting: ExportSetting | null
  supportsScale: boolean
}

export type ExportSettingItemProps = {
  children: (props: ExportSettingItemRenderProps) => ReactNode
  index: number
}

export function ExportSettingItem({ children, index }: ExportSettingItemProps) {
  const context = useExportContext()
  const setting = context.activeSettings[index] ?? null
  const supportsScale = setting
    ? context.formatSupportsScale(setting.format)
    : false
  const actions = useMemo<ExportSettingItemActions>(
    () => ({
      remove: () => context.removeSetting(index),
      updateFormat: (format) => context.updateFormat(index, format),
      updateScale: (scale) => context.updateScale(index, scale),
    }),
    [context, index]
  )

  return children({ actions, index, setting, supportsScale })
}
