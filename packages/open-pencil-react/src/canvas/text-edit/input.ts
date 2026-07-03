import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import { getPointerCoords } from "../../shared/input/geometry"
import type { HitTestFns } from "../../shared/input/hit-test"
import type { DragTextSelect } from "../../shared/input/types"

type TextEditInputOptions = {
  editor: Editor
  canvas: HTMLCanvasElement
  hitTests: () => HitTestFns
  getClickCount: () => number
  wasSelectedBeforeClickSequence: (id: string) => boolean
  setDrag: (drag: DragTextSelect) => void
}

function startTextEditingAt(
  hit: SceneNode,
  cx: number,
  cy: number,
  editor: Editor
) {
  editor.select([hit.id])
  editor.startTextEditing(hit.id)
  const textEditor = editor.textEditor
  if (!textEditor) {
    return
  }

  const abs = editor.graph.getAbsolutePosition(hit.id)
  textEditor.selectWordAt(cx - abs.x, cy - abs.y)
  editor.requestRender()
}

export function createTextEditInput({
  editor,
  canvas,
  hitTests,
  getClickCount,
  wasSelectedBeforeClickSequence,
  setDrag,
}: TextEditInputOptions) {
  function handleTextEditClick(
    cx: number,
    cy: number,
    shiftKey: boolean,
    pointerId: number
  ): boolean {
    const textEditor = editor.textEditor
    const editNode = editor.state.editingTextId
      ? editor.graph.getNode(editor.state.editingTextId)
      : null

    if (!textEditor || !editNode) {
      editor.commitTextEdit()
      return false
    }

    const abs = editor.graph.getAbsolutePosition(editNode.id)
    const localX = cx - abs.x
    const localY = cy - abs.y
    if (
      localX < 0 ||
      localY < 0 ||
      localX > editNode.width ||
      localY > editNode.height
    ) {
      editor.commitTextEdit()
      const hit = hitTests().hitTestInScope(cx, cy, true)
      if (hit?.type === "TEXT" && hit.id !== editNode.id) {
        startTextEditingAt(hit, cx, cy, editor)
        return true
      }
      return false
    }

    const clickCount = getClickCount()
    if (clickCount >= 3) {
      textEditor.selectAll()
    } else if (clickCount === 2) {
      textEditor.selectWordAt(localX, localY)
    } else {
      textEditor.setCursorAt(localX, localY, shiftKey)
      setDrag({ type: "text-select", pointerId, startX: cx, startY: cy })
    }

    editor.requestRender()
    return true
  }

  function getContainerDescendantHit(
    containerId: string,
    cx: number,
    cy: number
  ): SceneNode | null {
    const hit = editor.graph.hitTestDeep(cx, cy, editor.state.currentPageId)
    if (!hit) {
      return null
    }

    if (
      hit.id === containerId ||
      editor.graph.isDescendant(hit.id, containerId)
    ) {
      return hit
    }
    return null
  }

  function onDoubleClick(event: MouseEvent) {
    if (editor.state.editingTextId) {
      return
    }

    const { cx, cy } = getPointerCoords(event, canvas, editor)
    const selectedId =
      editor.state.selectedIds.size === 1
        ? [...editor.state.selectedIds][0]
        : undefined
    const selectedNode = selectedId
      ? editor.graph.getNode(selectedId)
      : undefined

    if (
      selectedId &&
      selectedNode &&
      editor.graph.isContainer(selectedId) &&
      !selectedNode.locked
    ) {
      const hit = getContainerDescendantHit(selectedId, cx, cy)
      editor.enterContainer(selectedId)
      if (hit?.type === "TEXT") {
        startTextEditingAt(hit, cx, cy, editor)
      } else if (hit) {
        editor.select([hit.id])
      } else {
        editor.clearSelection()
      }
      return
    }

    const fns = hitTests()
    const hit =
      fns.hitTestSectionTitle(cx, cy) ??
      fns.hitTestComponentLabel(cx, cy) ??
      fns.hitTestInScope(cx, cy, true)
    if (!hit) {
      return
    }

    if (hit.type === "TEXT") {
      const isTopLevelText = hit.parentId === editor.state.currentPageId
      if (
        !isTopLevelText &&
        selectedId !== hit.id &&
        !wasSelectedBeforeClickSequence(hit.id)
      ) {
        editor.select([hit.id])
        return
      }

      startTextEditingAt(hit, cx, cy, editor)
      return
    }

    editor.select([hit.id])
  }

  return { handleTextEditClick, onDoubleClick }
}

export function handleTextSelectMove(editor: Editor, cx: number, cy: number) {
  const textEditor = editor.textEditor
  const editNode = editor.state.editingTextId
    ? editor.graph.getNode(editor.state.editingTextId)
    : null

  if (!textEditor || !editNode) {
    return
  }

  const abs = editor.graph.getAbsolutePosition(editNode.id)
  textEditor.setCursorAt(cx - abs.x, cy - abs.y, true)
  editor.requestRender()
}
