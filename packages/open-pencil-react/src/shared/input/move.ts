import type { Editor } from "@open-pencil/core/editor"

import { applyMoveSnap } from "./move-snap"
import type { DragMove, DragOriginal } from "./types"
import { MOVE_DRAG_START_THRESHOLD_PX } from "./types"

function selectedRootIds(editor: Editor): string[] {
  const ids = [...editor.state.selectedIds]

  return ids.filter((id) => {
    let current = editor.graph.getNode(id)
    while (current?.parentId) {
      if (editor.state.selectedIds.has(current.parentId)) {
        return false
      }
      current = editor.graph.getNode(current.parentId)
    }
    return true
  })
}

export function selectionIsLocked(editor: Editor) {
  return (
    editor.state.selectedIds.size > 0 &&
    [...editor.state.selectedIds].every(
      (id) => editor.graph.getNode(id)?.locked
    )
  )
}

function collectMoveOriginals(editor: Editor) {
  const originals = new Map<string, DragOriginal>()

  for (const selectedId of editor.state.selectedIds) {
    const node = editor.graph.getNode(selectedId)
    if (!node) {
      continue
    }

    originals.set(selectedId, {
      x: node.x,
      y: node.y,
      parentId: node.parentId ?? editor.state.currentPageId,
    })
  }

  return originals
}

function duplicateAndDrag(
  cx: number,
  cy: number,
  sx: number,
  sy: number,
  editor: Editor
): DragMove {
  const previousSelection = new Set(editor.state.selectedIds)
  const newIds: string[] = []
  const originals = new Map<string, DragOriginal>()

  for (const id of selectedRootIds(editor)) {
    const source = editor.graph.getNode(id)
    if (!source) {
      continue
    }

    const parentId = source.parentId ?? editor.state.currentPageId
    const clone = editor.graph.cloneTree(id, parentId, {
      name: `${source.name} copy`,
    })

    if (!clone) {
      continue
    }

    newIds.push(clone.id)
    originals.set(clone.id, {
      x: clone.x,
      y: clone.y,
      parentId,
    })
  }

  editor.select(newIds)
  editor.requestRender()

  return {
    type: "move",
    startX: cx,
    startY: cy,
    currentX: cx,
    currentY: cy,
    startScreenX: sx,
    startScreenY: sy,
    dragStarted: true,
    originals,
    duplicated: true,
    duplicatedPreviousSelection: previousSelection,
  }
}

export function createSelectionMoveDrag(
  cx: number,
  cy: number,
  sx: number,
  sy: number,
  editor: Editor,
  duplicate: boolean
): DragMove {
  if (duplicate && editor.state.selectedIds.size > 0) {
    return duplicateAndDrag(cx, cy, sx, sy, editor)
  }

  return {
    type: "move",
    startX: cx,
    startY: cy,
    currentX: cx,
    currentY: cy,
    startScreenX: sx,
    startScreenY: sy,
    dragStarted: false,
    originals: collectMoveOriginals(editor),
  }
}

function isPastDragStartThreshold(d: DragMove, sx: number, sy: number) {
  const dx = sx - d.startScreenX
  const dy = sy - d.startScreenY

  return (
    dx * dx + dy * dy >=
    MOVE_DRAG_START_THRESHOLD_PX * MOVE_DRAG_START_THRESHOLD_PX
  )
}

export function handleMoveMove(
  d: DragMove,
  cx: number,
  cy: number,
  sx: number,
  sy: number,
  editor: Editor
) {
  d.currentX = cx
  d.currentY = cy

  if (!d.dragStarted) {
    if (!isPastDragStartThreshold(d, sx, sy)) {
      return
    }
    d.dragStarted = true
  }

  const snapped = applyMoveSnap(d, cx - d.startX, cy - d.startY, editor)
  const dx = snapped.dx
  const dy = snapped.dy

  d.snappedDx = dx
  d.snappedDy = dy

  editor.graph.runPreviewUpdates(() => {
    for (const [id, original] of d.originals) {
      editor.graph.updateNodePositionPreview(
        id,
        Math.round(original.x + dx),
        Math.round(original.y + dy)
      )
    }
  })
  editor.requestRepaint()
}

function hasMoved(d: DragMove, editor: Editor) {
  return [...d.originals].some(([id, original]) => {
    const node = editor.graph.getNode(id)
    return node && (node.x !== original.x || node.y !== original.y)
  })
}

function restoreOriginalPositions(d: DragMove, editor: Editor) {
  editor.graph.runPreviewUpdates(() => {
    for (const [id, original] of d.originals) {
      editor.graph.updateNodePositionPreview(id, original.x, original.y)
    }
  })
}

function applyFinalPositions(d: DragMove, editor: Editor) {
  const dx = d.snappedDx ?? d.currentX - d.startX
  const dy = d.snappedDy ?? d.currentY - d.startY

  for (const [id, original] of d.originals) {
    editor.updateNode(id, {
      x: Math.round(original.x + dx),
      y: Math.round(original.y + dy),
    })
  }
}

export function handleMoveUp(d: DragMove, editor: Editor) {
  if (!d.dragStarted) {
    editor.setSnapGuides([])
    return
  }

  const moved = hasMoved(d, editor)
  editor.setSnapGuides([])

  if (!moved) {
    if (d.duplicated) {
      for (const id of [...d.originals.keys()].reverse()) {
        editor.graph.deleteNode(id)
      }
      editor.select([...(d.duplicatedPreviousSelection ?? new Set<string>())])
      editor.requestRender()
    }
    return
  }

  restoreOriginalPositions(d, editor)
  applyFinalPositions(d, editor)

  if (d.duplicated) {
    editor.commitDuplicateMove(
      [...d.originals.keys()],
      d.duplicatedPreviousSelection ?? new Set<string>()
    )
  } else {
    editor.commitMoveWithReparent(d.originals)
  }

  editor.requestRender()
}
