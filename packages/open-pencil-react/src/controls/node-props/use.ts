import { useCallback, useMemo } from "react"

import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import { useEditor } from "../../editor/context"
import { useEditorVersion } from "../../editor/store"
import { MIXED, mergedNodeValue, type MixedValue } from "./helpers"

export type NodePatch = Partial<SceneNode>

export type NodePropSelectionState = {
  active: boolean
  activeNode: SceneNode | null
  editor: Editor
  ids: string[]
  isMulti: boolean
  merged: <K extends keyof SceneNode>(key: K) => MixedValue<SceneNode[K]>
  node: SceneNode | null
  nodes: SceneNode[]
  previewAll: (patch: NodePatch) => void
  updateAll: (patch: NodePatch) => void
  updateAllWithUndo: (patch: NodePatch, label?: string) => void
  commitAll: (previous: Map<string, NodePatch>, label?: string) => void
}

function applyToSelection(
  editor: Editor,
  nodes: readonly SceneNode[],
  patch: NodePatch,
  mode: "preview" | "undo",
  label?: string
) {
  if (nodes.length === 0) {
    return
  }

  const apply = () => {
    for (const node of nodes) {
      if (mode === "preview") {
        editor.updateNode(node.id, patch)
      } else {
        editor.updateNodeWithUndo(node.id, patch, label)
      }
    }
  }

  if (mode === "undo" && nodes.length > 1) {
    editor.undo.runBatch(label ?? "Update selection", apply)
    return
  }

  apply()
}

export function useNodeProps(): NodePropSelectionState {
  const editor = useEditor()
  const version = useEditorVersion()

  const nodes = useMemo(() => editor.getSelectedNodes(), [editor, version])
  const ids = useMemo(() => nodes.map((node) => node.id), [nodes])
  const node = nodes.length === 1 ? nodes[0] : null
  const activeNode = nodes[0] ?? null

  const merged = useCallback(
    <K extends keyof SceneNode>(key: K) => {
      if (nodes.length === 0) {
        return MIXED as MixedValue<SceneNode[K]>
      }
      return mergedNodeValue(nodes, key)
    },
    [nodes]
  )

  const previewAll = useCallback(
    (patch: NodePatch) => applyToSelection(editor, nodes, patch, "preview"),
    [editor, nodes]
  )

  const updateAll = useCallback(
    (patch: NodePatch) => applyToSelection(editor, nodes, patch, "undo"),
    [editor, nodes]
  )

  const updateAllWithUndo = useCallback(
    (patch: NodePatch, label?: string) =>
      applyToSelection(editor, nodes, patch, "undo", label),
    [editor, nodes]
  )

  const commitAll = useCallback(
    (previous: Map<string, NodePatch>, label?: string) => {
      if (nodes.length === 0) {
        return
      }

      const commit = () => {
        for (const node of nodes) {
          editor.commitNodeUpdate(node.id, previous.get(node.id) ?? {}, label)
        }
      }

      if (nodes.length > 1) {
        editor.undo.runBatch(label ?? "Update selection", commit)
        return
      }

      commit()
    },
    [editor, nodes]
  )

  return {
    active: nodes.length > 0,
    activeNode,
    editor,
    ids,
    isMulti: nodes.length > 1,
    merged,
    node,
    nodes,
    previewAll,
    updateAll,
    updateAllWithUndo,
    commitAll,
  }
}
