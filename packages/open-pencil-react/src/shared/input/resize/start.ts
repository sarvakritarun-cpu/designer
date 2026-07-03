import type { Editor } from "@open-pencil/core/editor"
import { cloneVectorNetwork } from "@open-pencil/core/scene-graph"

import { buildResizeCursor, getHitHandleByMatrix } from "../geometry"
import type { DragResize, OrigChildState } from "../types"

function collectDescendants(
  id: string,
  editor: Editor
): Map<string, OrigChildState> | null {
  const node = editor.graph.getNode(id)
  if (!node || (node.type !== "GROUP" && node.type !== "BOOLEAN_OPERATION")) {
    return null
  }

  const descendants = new Map<string, OrigChildState>()
  const stack = [...node.childIds]

  while (stack.length > 0) {
    const childId = stack.pop()
    if (childId === undefined) {
      break
    }

    const child = editor.graph.getNode(childId)
    if (!child) {
      continue
    }

    descendants.set(childId, {
      x: child.x,
      y: child.y,
      width: child.width,
      height: child.height,
      vectorNetwork: child.vectorNetwork
        ? cloneVectorNetwork(child.vectorNetwork)
        : null,
    })
    stack.push(...child.childIds)
  }

  return descendants.size > 0 ? descendants : null
}

export function tryStartResize(
  cx: number,
  cy: number,
  pointerId: number,
  editor: Editor
): DragResize | null {
  for (const id of editor.state.selectedIds) {
    const node = editor.graph.getNode(id)
    if (!node || node.locked) {
      continue
    }

    const handleResult = getHitHandleByMatrix(
      cx,
      cy,
      node,
      editor.graph,
      editor.state.zoom
    )

    if (!handleResult) {
      continue
    }

    return {
      type: "resize",
      pointerId,
      cursor: buildResizeCursor(handleResult.rotation),
      handle: handleResult.handle,
      startX: cx,
      startY: cy,
      origRect: {
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
      },
      nodeId: id,
      origVectorNetwork: node.vectorNetwork
        ? cloneVectorNetwork(node.vectorNetwork)
        : null,
      origChildren: collectDescendants(id, editor),
    }
  }

  return null
}
