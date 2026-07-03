import {
  canMakeBooleanSourceNode,
  hasVisibleStrokeSourceNode,
} from "@open-pencil/core/canvas"

import { useEditor } from "./context"
import { useEditorVersion } from "./store"

export type SelectionCapabilities = {
  canBooleanOperation: boolean
  canBringToFront: boolean
  canCopy: boolean
  canCreateComponent: boolean
  canCreateComponentSet: boolean
  canCreateInstance: boolean
  canCut: boolean
  canDelete: boolean
  canDetachInstance: boolean
  canDuplicate: boolean
  canExportSelection: boolean
  canFlatten: boolean
  canFlip: boolean
  canFrameSelection: boolean
  canGoToMainComponent: boolean
  canGroup: boolean
  canMoveToPage: boolean
  canOutlineStroke: boolean
  canOutlineText: boolean
  canPaste: boolean
  canRedo: boolean
  canSelectAll: boolean
  canSendToBack: boolean
  canToggleLock: boolean
  canToggleVisibility: boolean
  canUndo: boolean
  canUngroup: boolean
  canWrapInAutoLayout: boolean
  canZoomToSelection: boolean
}

export function useSelectionCapabilities(): SelectionCapabilities {
  const editor = useEditor()
  useEditorVersion()

  const selectedIds = [...editor.state.selectedIds]
  const selectedNodes = editor.getSelectedNodes()
  const selectedNode = editor.getSelectedNode()
  const hasSelection = selectedIds.length > 0
  const selectedNodesCanFlatten =
    selectedNodes.length > 0 &&
    selectedNodes.every((node) => canMakeBooleanSourceNode(node, editor.graph))
  const selectedNodeType = selectedNode?.type ?? null

  return {
    canBooleanOperation: selectedIds.length >= 2 && selectedNodesCanFlatten,
    canBringToFront: hasSelection,
    canCopy: hasSelection,
    canCreateComponent: hasSelection,
    canCreateComponentSet:
      selectedIds.length >= 2 &&
      selectedIds.every((id) => editor.graph.getNode(id)?.type === "COMPONENT"),
    canCreateInstance: selectedNodeType === "COMPONENT",
    canCut: hasSelection,
    canDelete: hasSelection,
    canDetachInstance: selectedNodeType === "INSTANCE",
    canDuplicate: hasSelection,
    canExportSelection: hasSelection,
    canFlatten: selectedNodesCanFlatten,
    canFlip: hasSelection,
    canFrameSelection: hasSelection,
    canGoToMainComponent: selectedNodeType === "INSTANCE",
    canGroup: selectedIds.length >= 2,
    canMoveToPage: hasSelection && editor.graph.getPages().length > 1,
    canOutlineStroke:
      selectedNodes.length > 0 &&
      selectedNodes.every(
        (node) =>
          hasVisibleStrokeSourceNode(node, editor.graph) &&
          canMakeBooleanSourceNode(node, editor.graph)
      ),
    canOutlineText:
      selectedNodes.length > 0 &&
      selectedNodes.every(
        (node) =>
          node.type === "TEXT" && canMakeBooleanSourceNode(node, editor.graph)
      ),
    canPaste: true,
    canRedo: editor.undo.canRedo,
    canSelectAll:
      editor.graph.getChildren(editor.state.currentPageId).length > 0,
    canSendToBack: hasSelection,
    canToggleLock: hasSelection,
    canToggleVisibility: hasSelection,
    canUndo: editor.undo.canUndo,
    canUngroup: selectedNodeType === "GROUP",
    canWrapInAutoLayout: hasSelection,
    canZoomToSelection: hasSelection,
  }
}
