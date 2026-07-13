import { useEditor } from "../../editor/context"
import { useEditorVersion } from "../../editor/store"
import {
  alignSelection,
  distributeSelection,
  distributionCapability,
  getAlignmentCapability,
  type AlignmentOperation,
  type AlignmentReference,
  type DistributionAxis,
} from "./engine"

export function useAlignment(
  reference: AlignmentReference,
  requestedKeyObjectId?: string | null
) {
  const editor = useEditor()
  useEditorVersion()
  const ids = [...editor.state.selectedIds]
  const capability = getAlignmentCapability(
    editor,
    ids,
    reference,
    requestedKeyObjectId
  )
  const distributeCapability = distributionCapability(editor, ids)
  const referenceCapabilities = {
    auto: getAlignmentCapability(editor, ids, "auto"),
    "key-object": getAlignmentCapability(
      editor,
      ids,
      "key-object",
      requestedKeyObjectId
    ),
    parent: getAlignmentCapability(editor, ids, "parent"),
    selection: getAlignmentCapability(editor, ids, "selection"),
  }
  const keyObject = capability.keyObjectId
    ? (editor.graph.getNode(capability.keyObjectId) ?? null)
    : null
  const selectionOptions = ids.flatMap((id) => {
    const node = editor.graph.getNode(id)
    return node ? [{ id, name: node.name || node.type }] : []
  })

  return {
    capability,
    distributeCapability,
    ids,
    keyObject,
    referenceCapabilities,
    selectionOptions,
    align(operation: AlignmentOperation) {
      return alignSelection(
        editor,
        ids,
        reference,
        operation,
        requestedKeyObjectId
      )
    },
    distribute(axis: DistributionAxis) {
      return distributeSelection(editor, ids, axis)
    },
  }
}
