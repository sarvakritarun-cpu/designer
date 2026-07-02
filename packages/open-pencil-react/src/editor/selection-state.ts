import type { SceneNode } from "@open-pencil/core/scene-graph"

import { useEditor } from "./context"
import { useEditorVersion } from "./store"

export type SelectionState = {
  selectedIds: readonly string[]
  selectedCount: number
  hasSelection: boolean
  selectedNode: SceneNode | null
  selectedNodeType: SceneNode["type"] | null
}

export function useSelectionState(): SelectionState {
  const editor = useEditor()
  useEditorVersion()

  const selectedIds = Object.freeze([...editor.state.selectedIds])
  const selectedNode = editor.getSelectedNode() ?? null

  return {
    selectedIds,
    selectedCount: selectedIds.length,
    hasSelection: selectedIds.length > 0,
    selectedNode,
    selectedNodeType: selectedNode?.type ?? null,
  }
}
