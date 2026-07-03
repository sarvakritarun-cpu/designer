import type { Editor } from "@open-pencil/core/editor"

export type LayerDragInstruction =
  "make-child" | "reorder-above" | "reorder-below"

export type LayerDragState = {
  draggingId: string | null
  instruction: LayerDragInstruction | null
  instructionTargetId: string | null
}

export type LayerDropOperation = {
  instruction: LayerDragInstruction
  sourceId: string
  targetId: string
}

export function isInvalidLayerDrop(
  editor: Editor,
  sourceId: string,
  targetId: string
) {
  return sourceId === targetId || editor.graph.isDescendant(targetId, sourceId)
}

export function applyLayerDrop(editor: Editor, operation: LayerDropOperation) {
  const { instruction, sourceId, targetId } = operation
  if (isInvalidLayerDrop(editor, sourceId, targetId)) {
    return false
  }

  const targetNode = editor.graph.getNode(targetId)
  if (!targetNode) {
    return false
  }

  if (instruction === "make-child") {
    if (!editor.graph.isContainer(targetId)) {
      return false
    }
    editor.reorderChildWithUndo(sourceId, targetId, targetNode.childIds.length)
    return true
  }

  const targetParentId = targetNode.parentId ?? editor.state.currentPageId
  const targetParent = editor.graph.getNode(targetParentId)
  if (!targetParent) {
    return false
  }

  const targetIndex = targetParent.childIds.indexOf(targetId)
  if (targetIndex === -1) {
    return false
  }

  editor.reorderChildWithUndo(
    sourceId,
    targetParentId,
    instruction === "reorder-above" ? targetIndex : targetIndex + 1
  )
  return true
}
