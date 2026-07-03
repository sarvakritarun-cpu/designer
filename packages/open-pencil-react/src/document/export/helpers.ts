import { BUILTIN_IO_FORMATS, IORegistry } from "@open-pencil/core/io"
import type { Editor } from "@open-pencil/core/editor"
import type { PluginDataEntry, SceneNode } from "@open-pencil/core/scene-graph"

export type ExportFormatId = "jpg" | "pdf" | "png" | "svg" | "webp"

export type ExportSetting = {
  format: ExportFormatId
  scale: number
}

export type ExportPanelTarget = "page" | "selection"

export type ExportableSceneNode = SceneNode & {
  exportSettings?: ExportSetting[]
}

export const EXPORT_SCALES = [0.5, 0.75, 1, 1.5, 2, 3, 4] as const
export const EXPORT_FORMATS: ExportFormatId[] = [
  "png",
  "jpg",
  "webp",
  "svg",
  "pdf",
]
export const MIN_EXPORT_SCALE = 0.01
export const MAX_EXPORT_SCALE = 1024

const OPEN_PENCIL_PLUGIN_ID = "open-pencil"
const EXPORT_SETTINGS_PLUGIN_KEY = "exportSettings"

const io = new IORegistry(BUILTIN_IO_FORMATS)

export function clampExportScale(scale: number): number {
  return Math.min(MAX_EXPORT_SCALE, Math.max(MIN_EXPORT_SCALE, scale))
}

export function createDefaultExportSetting(): ExportSetting {
  return { format: "png", scale: 1 }
}

export function formatSupportsScale(format: ExportFormatId) {
  return io.getFormat(format)?.exportOptions?.scale ?? false
}

export function exportSettingsForNode(node: SceneNode | undefined) {
  return [...((node as ExportableSceneNode | undefined)?.exportSettings ?? [])]
}

export function exportSettingsEqual(a: ExportSetting[], b: ExportSetting[]) {
  if (a.length !== b.length) {
    return false
  }
  return a.every((setting, index) => {
    const other = b[index]
    return setting.scale === other?.scale && setting.format === other?.format
  })
}

export function nextExportSetting(settings: ExportSetting[]): ExportSetting {
  const last = settings.at(-1)
  if (!last) {
    return createDefaultExportSetting()
  }
  return {
    format: last.format,
    scale: clampExportScale(last.scale * 2),
  }
}

export function syncExportSettingsPluginData(
  pluginData: PluginDataEntry[],
  settings: ExportSetting[]
): PluginDataEntry[] {
  const withoutExportSettings = pluginData.filter(
    (entry) =>
      !(
        entry.pluginId === OPEN_PENCIL_PLUGIN_ID &&
        entry.key === EXPORT_SETTINGS_PLUGIN_KEY
      )
  )

  if (settings.length === 0) {
    return withoutExportSettings
  }

  return [
    ...withoutExportSettings,
    {
      key: EXPORT_SETTINGS_PLUGIN_KEY,
      pluginId: OPEN_PENCIL_PLUGIN_ID,
      value: JSON.stringify(settings),
    },
  ]
}

export function updateExportSettingsForTargets(
  editor: Editor,
  targetIds: readonly string[],
  label: string,
  update: (settings: ExportSetting[]) => ExportSetting[]
) {
  editor.undo.runBatch(label, () => {
    for (const id of targetIds) {
      const node = editor.graph.getNode(id)
      if (!node) {
        continue
      }
      const exportSettings = update(exportSettingsForNode(node))
      editor.updateNodeWithUndo(
        id,
        {
          exportSettings,
          pluginData: syncExportSettingsPluginData(
            node.pluginData,
            exportSettings
          ),
        } as Partial<SceneNode>,
        label
      )
    }
  })
}
