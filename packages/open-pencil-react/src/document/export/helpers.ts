import {
  BUILTIN_IO_FORMATS,
  IORegistry,
  type ExportRequest,
  type ExportResult,
} from "@open-pencil/core/io"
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

function exportFileBase(name: string) {
  const sanitized = [...name]
    .map((character) => (character.charCodeAt(0) < 32 ? "-" : character))
    .join("")
    .trim()
    .replace(/[<>:"/\\|?*]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
  return sanitized || "design"
}

function exportRequest(
  editor: Editor,
  target: ExportPanelTarget,
  targetIds: readonly string[]
): ExportRequest {
  if (target === "page") {
    return {
      graph: editor.graph,
      target: { pageId: editor.state.currentPageId, scope: "page" },
    }
  }

  return {
    graph: editor.graph,
    target: { nodeIds: [...targetIds], scope: "selection" },
  }
}

type ExportJob = {
  name: string
  nodeIds: string[]
  request: ExportRequest
}

function exportJobs(
  editor: Editor,
  target: ExportPanelTarget,
  targetIds: readonly string[],
  name: string
): ExportJob[] {
  if (target === "page") {
    const page = editor.graph.getNode(editor.state.currentPageId)
    return [
      {
        name,
        nodeIds: page?.childIds ?? [],
        request: exportRequest(editor, target, targetIds),
      },
    ]
  }

  return targetIds.map((nodeId) => ({
    name: editor.graph.getNode(nodeId)?.name ?? name,
    nodeIds: [nodeId],
    request: exportRequest(editor, target, [nodeId]),
  }))
}

function downloadExportResult(result: ExportResult, fileName: string) {
  const data =
    typeof result.data === "string"
      ? result.data
      : new Uint8Array(result.data).slice().buffer
  const url = URL.createObjectURL(new Blob([data], { type: result.mimeType }))
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  anchor.hidden = true
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

function uniqueExportFileName(
  stem: string,
  extension: string,
  usedFileNames: Set<string>
) {
  let fileName = `${stem}.${extension}`
  let duplicateNumber = 2
  while (usedFileNames.has(fileName)) {
    fileName = `${stem}-${duplicateNumber}.${extension}`
    duplicateNumber += 1
  }
  usedFileNames.add(fileName)
  return fileName
}

export async function downloadConfiguredExports(
  editor: Editor,
  target: ExportPanelTarget,
  targetIds: readonly string[],
  name: string,
  settings: readonly ExportSetting[]
) {
  if (settings.length === 0) {
    throw new Error("Add an export setting before downloading.")
  }

  const renderer = editor.renderer
  const usedFileNames = new Set<string>()

  for (const job of exportJobs(editor, target, targetIds, name)) {
    const baseName = exportFileBase(job.name)

    for (const setting of settings) {
      let restoreTextMeasurer: (() => void) | null = null
      if (renderer && formatSupportsScale(setting.format)) {
        renderer.invalidateAllPictures()
        restoreTextMeasurer = await renderer.prepareForExport(
          editor.graph,
          editor.state.currentPageId,
          job.nodeIds
        )
      }

      let result: ExportResult
      try {
        result = await io.exportContent(
          setting.format,
          job.request,
          { scale: setting.scale },
          renderer ? { canvasKit: renderer.ck, renderer } : undefined
        )
      } finally {
        restoreTextMeasurer?.()
      }

      const scaleSuffix =
        formatSupportsScale(setting.format) && setting.scale !== 1
          ? `@${setting.scale}x`
          : ""
      const stem = `${baseName}${scaleSuffix}`
      downloadExportResult(
        result,
        uniqueExportFileName(stem, result.extension, usedFileNames)
      )
    }
  }
}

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
