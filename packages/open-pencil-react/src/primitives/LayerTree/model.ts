import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

export type LayerNode = {
  children?: LayerNode[]
  id: string
  layoutMode: SceneNode["layoutMode"]
  level: number
  locked: boolean
  name: string
  parentId: string | null
  type: SceneNode["type"]
  visible: boolean
}

function nodeToLayerNode(node: SceneNode, level: number): LayerNode {
  return {
    id: node.id,
    layoutMode: node.layoutMode,
    level,
    locked: node.locked,
    name: node.name,
    parentId: node.parentId,
    type: node.type,
    visible: node.visible,
  }
}

export function buildLayerTree(
  editor: Editor,
  parentId = editor.state.currentPageId,
  level = 1
): LayerNode[] {
  const parent = editor.graph.getNode(parentId)
  if (!parent) {
    return []
  }

  return parent.childIds
    .map((childId) => editor.graph.getNode(childId))
    .filter((node): node is SceneNode => Boolean(node))
    .map((node) => ({
      ...nodeToLayerNode(node, level),
      children:
        node.childIds.length > 0
          ? buildLayerTree(editor, node.id, level + 1)
          : undefined,
    }))
}

export function flattenLayerTree(
  nodes: readonly LayerNode[],
  expanded: ReadonlySet<string>
): LayerNode[] {
  const flat: LayerNode[] = []
  for (const node of nodes) {
    flat.push(node)
    if (node.children?.length && expanded.has(node.id)) {
      flat.push(...flattenLayerTree(node.children, expanded))
    }
  }
  return flat
}

export function collectLayerAncestors(
  editor: Editor,
  nodeId: string
): string[] {
  const ancestors: string[] = []
  let node = editor.graph.getNode(nodeId)

  while (node?.parentId && node.parentId !== editor.state.currentPageId) {
    ancestors.push(node.parentId)
    node = editor.graph.getNode(node.parentId)
  }

  return ancestors
}
