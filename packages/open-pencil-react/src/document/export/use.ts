import { useCallback, useMemo, useRef, useState } from "react"

import type { Editor } from "@open-pencil/core/editor"

import { useEditor } from "../../editor/context"
import { useEditorVersion } from "../../editor/store"
import {
  EXPORT_FORMATS,
  EXPORT_SCALES,
  MAX_EXPORT_SCALE,
  MIN_EXPORT_SCALE,
  clampExportScale,
  downloadConfiguredExports,
  exportSettingsEqual,
  exportSettingsForNode,
  formatSupportsScale,
  nextExportSetting,
  updateExportSettingsForTargets,
  type ExportFormatId,
  type ExportPanelTarget,
  type ExportSetting,
} from "./helpers"

export type ExportActions = {
  addPageSetting: () => void
  addSelectionSetting: () => void
  addSetting: () => void
  removePageSetting: (index: number) => void
  removeSelectionSetting: (index: number) => void
  removeSetting: (index: number) => void
  updateFormat: (index: number, format: ExportFormatId) => void
  updatePageFormat: (index: number, format: ExportFormatId) => void
  updatePageScale: (index: number, scale: number) => void
  updateScale: (index: number, scale: number) => void
  updateSelectionFormat: (index: number, format: ExportFormatId) => void
  updateSelectionScale: (index: number, scale: number) => void
}

export type ExportState = ExportActions & {
  activeName: string
  activeSettings: ExportSetting[]
  activeTarget: ExportPanelTarget
  clampExportScale: typeof clampExportScale
  currentPageName: string
  editor: Editor
  exportActive: () => Promise<void>
  exportError: string | null
  formatSupportsScale: typeof formatSupportsScale
  formats: ExportFormatId[]
  hasSelection: boolean
  isExporting: boolean
  maxScale: number
  minScale: number
  mixed: boolean
  scales: typeof EXPORT_SCALES
  selectedIds: string[]
  selectedNodeName: string | null
  targetIds: string[]
}

export function useExport(): ExportState {
  const editor = useEditor()
  const version = useEditorVersion()
  const exportInFlightRef = useRef(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  const selectedIds = useMemo(() => {
    void version
    return [...editor.state.selectedIds]
  }, [editor, version])
  const hasSelection = selectedIds.length > 0
  const activeTarget: ExportPanelTarget = hasSelection ? "selection" : "page"
  const targetIds = useMemo(() => {
    void version
    return hasSelection ? selectedIds : [editor.state.currentPageId]
  }, [editor, hasSelection, selectedIds, version])

  const selectedNodeName = useMemo(() => {
    if (selectedIds.length === 1) {
      return editor.graph.getNode(selectedIds[0])?.name ?? "Export"
    }
    if (selectedIds.length > 1) {
      return `${selectedIds.length} layers`
    }
    return null
  }, [editor, selectedIds])

  const currentPageName =
    editor.graph.getNode(editor.state.currentPageId)?.name ?? "Page"
  const activeName =
    activeTarget === "selection"
      ? (selectedNodeName ?? "Export")
      : currentPageName
  const activeSettings = exportSettingsForNode(
    targetIds[0] ? editor.graph.getNode(targetIds[0]) : undefined
  )
  const mixed = useMemo(() => {
    const [firstId, ...otherIds] = targetIds
    if (!firstId || otherIds.length === 0) {
      return false
    }
    const first = exportSettingsForNode(editor.graph.getNode(firstId))
    return otherIds.some(
      (id) =>
        !exportSettingsEqual(
          first,
          exportSettingsForNode(editor.graph.getNode(id))
        )
    )
  }, [editor, targetIds])

  function addSetting() {
    updateExportSettingsForTargets(
      editor,
      targetIds,
      "Add export setting",
      (settings) => [...settings, nextExportSetting(settings)]
    )
  }

  function removeSetting(index: number) {
    updateExportSettingsForTargets(
      editor,
      targetIds,
      "Remove export setting",
      (settings) => settings.filter((_, settingIndex) => settingIndex !== index)
    )
  }

  function updateScale(index: number, scale: number) {
    updateExportSettingsForTargets(
      editor,
      targetIds,
      "Update export scale",
      (settings) =>
        settings.map((setting, settingIndex) =>
          settingIndex === index
            ? { ...setting, scale: clampExportScale(scale) }
            : setting
        )
    )
  }

  function updateFormat(index: number, format: ExportFormatId) {
    updateExportSettingsForTargets(
      editor,
      targetIds,
      "Update export format",
      (settings) =>
        settings.map((setting, settingIndex) =>
          settingIndex === index ? { ...setting, format } : setting
        )
    )
  }

  const exportActive = useCallback(async () => {
    if (exportInFlightRef.current) return
    exportInFlightRef.current = true
    setIsExporting(true)
    setExportError(null)
    try {
      await downloadConfiguredExports(
        editor,
        activeTarget,
        targetIds,
        activeName,
        activeSettings
      )
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "Unable to export design."
      )
    } finally {
      exportInFlightRef.current = false
      setIsExporting(false)
    }
  }, [activeName, activeSettings, activeTarget, editor, targetIds])

  return {
    activeName,
    activeSettings,
    activeTarget,
    addPageSetting: addSetting,
    addSelectionSetting: addSetting,
    addSetting,
    clampExportScale,
    currentPageName,
    editor,
    exportActive,
    exportError,
    formatSupportsScale,
    formats: EXPORT_FORMATS,
    hasSelection,
    isExporting,
    maxScale: MAX_EXPORT_SCALE,
    minScale: MIN_EXPORT_SCALE,
    mixed,
    removePageSetting: removeSetting,
    removeSelectionSetting: removeSetting,
    removeSetting,
    scales: EXPORT_SCALES,
    selectedIds,
    selectedNodeName,
    targetIds,
    updateFormat,
    updatePageFormat: updateFormat,
    updatePageScale: updateScale,
    updateScale,
    updateSelectionFormat: updateFormat,
    updateSelectionScale: updateScale,
  }
}
