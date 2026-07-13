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
  constrain: boolean,
  editor: Editor
) {
  const { origRect } = drag
  const newRect = calculateResizeRect(
    drag.handle,
    origRect,
    cx - drag.startX,
    cy - drag.startY,
    constrain
  )

  const threshold = 5 / editor.state.zoom
  const firstNode = editor.graph.getNode(drag.nodeId)
  const guides: any[] = []

  if (firstNode) {
    const parentId = firstNode.parentId ?? editor.state.currentPageId
    const parentNode = !editor.isTopLevel(parentId)
      ? editor.graph.getNode(parentId)
      : null
    const parentAbsolute = !editor.isTopLevel(parentId)
      ? editor.graph.getAbsolutePosition(parentId)
      : { x: 0, y: 0 }

    const siblings = editor.graph
      .getChildren(parentId)
      .filter((node) => node.id !== drag.nodeId)

    const targetsX: { value: number; sourceY: number; sourceHeight: number }[] =
      []
    const targetsY: { value: number; sourceX: number; sourceWidth: number }[] =
      []

    // 1. Parent Frame targets
    if (parentNode && (parentNode.width > 0 || parentNode.height > 0)) {
      targetsX.push({ value: 0, sourceY: 0, sourceHeight: parentNode.height })
      targetsX.push({
        value: parentNode.width,
        sourceY: 0,
        sourceHeight: parentNode.height,
      })
      targetsX.push({
        value: parentNode.width / 2,
        sourceY: 0,
        sourceHeight: parentNode.height,
      })

      targetsY.push({ value: 0, sourceX: 0, sourceWidth: parentNode.width })
      targetsY.push({
        value: parentNode.height,
        sourceX: 0,
        sourceWidth: parentNode.width,
      })
      targetsY.push({
        value: parentNode.height / 2,
        sourceX: 0,
        sourceWidth: parentNode.width,
      })
    }

    // 2. Sibling targets
    for (const sibling of siblings) {
      if (sibling.width > 0 || sibling.height > 0) {
        targetsX.push({
          value: sibling.x,
          sourceY: sibling.y,
          sourceHeight: sibling.height,
        })
        targetsX.push({
          value: sibling.x + sibling.width,
          sourceY: sibling.y,
          sourceHeight: sibling.height,
        })
        targetsX.push({
          value: sibling.x + sibling.width / 2,
          sourceY: sibling.y,
          sourceHeight: sibling.height,
        })

        targetsY.push({
          value: sibling.y,
          sourceX: sibling.x,
          sourceWidth: sibling.width,
        })
        targetsY.push({
          value: sibling.y + sibling.height,
          sourceX: sibling.x,
          sourceWidth: sibling.width,
        })
        targetsY.push({
          value: sibling.y + sibling.height / 2,
          sourceX: sibling.x,
          sourceWidth: sibling.width,
        })
      }
    }

    const handle = drag.handle
    let snapX: number | null = null
    let bestTargetX: (typeof targetsX)[number] | null = null
    let minDiffX = threshold

    // Snap on X axis
    if (handle.includes("w")) {
      for (const target of targetsX) {
        const diff = Math.abs(newRect.x - target.value)
        if (diff < minDiffX) {
          minDiffX = diff
          snapX = target.value
          bestTargetX = target
        }
      }
      if (snapX !== null && bestTargetX) {
        const right = newRect.x + newRect.width
        newRect.x = snapX
        newRect.width = Math.max(1, right - newRect.x)

        const fromY = Math.min(newRect.y, bestTargetX.sourceY)
        const toY = Math.max(
          newRect.y + newRect.height,
          bestTargetX.sourceY + bestTargetX.sourceHeight
        )
        guides.push({
          axis: "x",
          position: snapX + parentAbsolute.x,
          from: fromY + parentAbsolute.y,
          to: toY + parentAbsolute.y,
        })
      }
    } else if (handle.includes("e")) {
      for (const target of targetsX) {
        const diff = Math.abs(newRect.x + newRect.width - target.value)
        if (diff < minDiffX) {
          minDiffX = diff
          snapX = target.value
          bestTargetX = target
        }
      }
      if (snapX !== null && bestTargetX) {
        newRect.width = Math.max(1, snapX - newRect.x)

        const fromY = Math.min(newRect.y, bestTargetX.sourceY)
        const toY = Math.max(
          newRect.y + newRect.height,
          bestTargetX.sourceY + bestTargetX.sourceHeight
        )
        guides.push({
          axis: "x",
          position: snapX + parentAbsolute.x,
          from: fromY + parentAbsolute.y,
          to: toY + parentAbsolute.y,
        })
      }
    }

    // Snap on Y axis
    let snapY: number | null = null
    let bestTargetY: (typeof targetsY)[number] | null = null
    let minDiffY = threshold

    if (handle.includes("n") || handle === "nw" || handle === "ne") {
      for (const target of targetsY) {
        const diff = Math.abs(newRect.y - target.value)
        if (diff < minDiffY) {
          minDiffY = diff
          snapY = target.value
          bestTargetY = target
        }
      }
      if (snapY !== null && bestTargetY) {
        const bottom = newRect.y + newRect.height
        newRect.y = snapY
        newRect.height = Math.max(1, bottom - newRect.y)

        const fromX = Math.min(newRect.x, bestTargetY.sourceX)
        const toX = Math.max(
          newRect.x + newRect.width,
          bestTargetY.sourceX + bestTargetY.sourceWidth
        )
        guides.push({
          axis: "y",
          position: snapY + parentAbsolute.y,
          from: fromX + parentAbsolute.x,
          to: toX + parentAbsolute.x,
        })
      }
    } else if (handle.includes("s") || handle === "sw" || handle === "se") {
      for (const target of targetsY) {
        const diff = Math.abs(newRect.y + newRect.height - target.value)
        if (diff < minDiffY) {
          minDiffY = diff
          snapY = target.value
          bestTargetY = target
        }
      }
      if (snapY !== null && bestTargetY) {
        newRect.height = Math.max(1, snapY - newRect.y)

        const fromX = Math.min(newRect.x, bestTargetY.sourceX)
        const toX = Math.max(
          newRect.x + newRect.width,
          bestTargetY.sourceX + bestTargetY.sourceWidth
        )
        guides.push({
          axis: "y",
          position: snapY + parentAbsolute.y,
          from: fromX + parentAbsolute.x,
          to: toX + parentAbsolute.x,
        })
      }
    }

    // Re-constrain aspect ratio if snapped
    if (
      constrain &&
      (snapX !== null || snapY !== null) &&
      origRect.width > 0 &&
      origRect.height > 0
    ) {
      const aspect = origRect.width / origRect.height
      if (snapX !== null && snapY === null) {
        const newHeight = Math.round(newRect.width / aspect)
        if (handle.includes("n") || handle === "nw" || handle === "ne") {
          const bottom = newRect.y + newRect.height
          newRect.y = bottom - newHeight
        }
        newRect.height = newHeight
      } else if (snapY !== null && snapX === null) {
        const newWidth = Math.round(newRect.height * aspect)
        if (handle.includes("w") || handle === "nw" || handle === "sw") {
          const right = newRect.x + newRect.width
          newRect.x = right - newWidth
        }
        newRect.width = newWidth
      }
    }
  }

  editor.setSnapGuides?.(guides)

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
  const { changes, newRect } = resizeChanges(drag, cx, cy, constrain, editor)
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
  editor.setSnapGuides?.([])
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
