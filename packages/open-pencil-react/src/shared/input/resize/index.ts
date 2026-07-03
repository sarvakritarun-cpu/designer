import type { Editor } from "@open-pencil/core/editor"
import { computeLayout } from "@open-pencil/core/layout"
import {
  cloneVectorNetwork,
  type SceneNode,
} from "@open-pencil/core/scene-graph"

import type { DragResize, OrigChildState } from "../types"
import { calculateResizeRect, constrainToAspectRatio } from "./rect"
import { tryStartResize } from "./start"
import { scaleVectorNetworkForResize } from "./vector"

function resizeChanges(
  drag: DragResize,
  cx: number,
  cy: number,
  constrain: boolean
) {
  const { origRect } = drag
  const newRect = calculateResizeRect(
    drag.handle,
    origRect,
    cx - drag.startX,
    cy - drag.startY,
    constrain
  )
  const changes: Partial<SceneNode> = { ...newRect }
  const resizedVectorNetwork = scaleVectorNetworkForResize(
    drag.origVectorNetwork,
    origRect.width,
    origRect.height,
    newRect.width,
    newRect.height
  )

  if (resizedVectorNetwork) {
    changes.vectorNetwork = resizedVectorNetwork
  }

  return { changes, newRect }
}

type ResizeSnapshot = Pick<SceneNode, "x" | "y" | "width" | "height"> & {
  vectorNetwork: SceneNode["vectorNetwork"]
}

function nodeResizeSnapshot(node: SceneNode): ResizeSnapshot {
  return {
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    vectorNetwork: node.vectorNetwork
      ? cloneVectorNetwork(node.vectorNetwork)
      : null,
  }
}

function originalNodeSnapshot(drag: DragResize): ResizeSnapshot {
  return {
    ...drag.origRect,
    vectorNetwork: drag.origVectorNetwork
      ? cloneVectorNetwork(drag.origVectorNetwork)
      : null,
  }
}

function originalChildSnapshot(original: OrigChildState): ResizeSnapshot {
  return {
    x: original.x,
    y: original.y,
    width: original.width,
    height: original.height,
    vectorNetwork: original.vectorNetwork
      ? cloneVectorNetwork(original.vectorNetwork)
      : null,
  }
}

function applySnapshot(
  editor: Editor,
  nodeId: string,
  snapshot: ResizeSnapshot
) {
  editor.updateNode(nodeId, snapshot)
  editor.renderer?.invalidateVectorPath(nodeId)
}

function restorePreviewState(
  drag: DragResize,
  editor: Editor,
  originalNode: ResizeSnapshot
) {
  editor.graph.updateNodePreview(drag.nodeId, originalNode)

  if (!drag.origChildren) {
    return
  }

  for (const [childId, original] of drag.origChildren) {
    editor.graph.updateNodePreview(childId, originalChildSnapshot(original))
  }
}

function collectFinalChildren(drag: DragResize, editor: Editor) {
  const finalChildren = new Map<string, ResizeSnapshot>()

  if (!drag.origChildren) {
    return finalChildren
  }

  for (const [childId] of drag.origChildren) {
    const child = editor.graph.getNode(childId)
    if (child) {
      finalChildren.set(childId, nodeResizeSnapshot(child))
    }
  }

  return finalChildren
}

function applyResizeSnapshots(
  editor: Editor,
  nodeId: string,
  nodeSnapshot: ResizeSnapshot,
  childSnapshots: Map<string, ResizeSnapshot>
) {
  applySnapshot(editor, nodeId, nodeSnapshot)

  for (const [childId, childSnapshot] of childSnapshots) {
    applySnapshot(editor, childId, childSnapshot)
  }
}

function snapshotChanged(a: ResizeSnapshot, b: ResizeSnapshot) {
  return (
    a.x !== b.x || a.y !== b.y || a.width !== b.width || a.height !== b.height
  )
}

function hasResizeChanged(
  originalNode: ResizeSnapshot,
  finalNode: ResizeSnapshot,
  originalChildren: Map<string, OrigChildState> | null,
  finalChildren: Map<string, ResizeSnapshot>
) {
  if (snapshotChanged(originalNode, finalNode)) {
    return true
  }

  for (const [childId, original] of originalChildren ?? []) {
    const finalChild = finalChildren.get(childId)
    if (
      finalChild &&
      snapshotChanged(originalChildSnapshot(original), finalChild)
    ) {
      return true
    }
  }

  return false
}

function pushResizeUndoEntry(
  drag: DragResize,
  editor: Editor,
  originalNode: ResizeSnapshot,
  finalNode: ResizeSnapshot,
  finalChildren: Map<string, ResizeSnapshot>
) {
  const originalChildren = new Map<string, ResizeSnapshot>()

  for (const [childId, original] of drag.origChildren ?? []) {
    originalChildren.set(childId, originalChildSnapshot(original))
  }

  editor.pushUndoEntry({
    label: "Resize",
    forward: () => {
      applyResizeSnapshots(editor, drag.nodeId, finalNode, finalChildren)
    },
    inverse: () => {
      applyResizeSnapshots(editor, drag.nodeId, originalNode, originalChildren)
    },
  })
}

export function applyResize(
  drag: DragResize,
  cx: number,
  cy: number,
  constrain: boolean,
  editor: Editor
) {
  const { changes, newRect } = resizeChanges(drag, cx, cy, constrain)
  editor.graph.updateNodePreview(drag.nodeId, changes)

  if (
    drag.origChildren &&
    drag.origRect.width > 0 &&
    drag.origRect.height > 0
  ) {
    const sx = newRect.width / drag.origRect.width
    const sy = newRect.height / drag.origRect.height

    for (const [childId, original] of drag.origChildren) {
      const childWidth = Math.round(Math.max(1, original.width * sx))
      const childHeight = Math.round(Math.max(1, original.height * sy))
      const childChanges: Partial<SceneNode> = {
        x: Math.round(original.x * sx),
        y: Math.round(original.y * sy),
        width: childWidth,
        height: childHeight,
      }

      if (original.vectorNetwork) {
        const scaledVectorNetwork = scaleVectorNetworkForResize(
          original.vectorNetwork,
          original.width,
          original.height,
          childWidth,
          childHeight
        )
        if (scaledVectorNetwork) {
          childChanges.vectorNetwork = scaledVectorNetwork
        }
      }

      editor.graph.updateNodePreview(childId, childChanges)
      editor.renderer?.invalidateVectorPath(childId)
    }
  }

  const node = editor.graph.getNode(drag.nodeId)
  if (node?.layoutMode !== "NONE") {
    editor.graph.runPreviewUpdates(() =>
      computeLayout(editor.graph, drag.nodeId)
    )
  }
  editor.requestRepaint()
}

export function commitResizePreview(drag: DragResize, editor: Editor) {
  const node = editor.graph.getNode(drag.nodeId)
  if (!node) {
    return
  }

  const originalNode = originalNodeSnapshot(drag)
  const finalNode = nodeResizeSnapshot(node)
  const finalChildren = collectFinalChildren(drag, editor)

  restorePreviewState(drag, editor, originalNode)
  if (
    !hasResizeChanged(originalNode, finalNode, drag.origChildren, finalChildren)
  ) {
    editor.requestRepaint()
    return
  }

  applyResizeSnapshots(editor, drag.nodeId, finalNode, finalChildren)
  pushResizeUndoEntry(drag, editor, originalNode, finalNode, finalChildren)
  editor.requestRepaint()
}

export {
  calculateResizeRect,
  constrainToAspectRatio,
  scaleVectorNetworkForResize,
  tryStartResize,
}
