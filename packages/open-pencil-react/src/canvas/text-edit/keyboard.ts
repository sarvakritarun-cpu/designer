import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import { extendSelectionForDeletion, handleNavigationKey } from "./navigation"

type TextKeyboardOptions = {
  editor: Editor
  focusCanvas: () => void
  getEditingNode: () => SceneNode | null
  isComposing: () => boolean
  insertText: (text: string, node: SceneNode) => void
  deleteText: (node: SceneNode, forward: boolean) => void
  resetBlink: () => void
  handleCopy: () => void
  handleCut: (node: SceneNode | null) => void
  handlePaste: (node: SceneNode | null) => Promise<void>
  toggleBold: (node: SceneNode) => void
  toggleItalic: (node: SceneNode) => void
  toggleUnderline: (node: SceneNode) => void
}

export function createTextKeyDownHandler(options: TextKeyboardOptions) {
  type MetaAction = (node: SceneNode) => void
  const metaKeyActions: Partial<Record<string, MetaAction>> = {
    KeyA: () => options.editor.textEditor?.selectAll(),
    KeyC: () => options.handleCopy(),
    KeyX: (node) => options.handleCut(node),
    KeyV: (node) => void options.handlePaste(node),
    KeyB: (node) => options.toggleBold(node),
    KeyI: (node) => options.toggleItalic(node),
    KeyU: (node) => options.toggleUnderline(node),
  }

  function handleMetaKey(event: KeyboardEvent, node: SceneNode) {
    const action = metaKeyActions[event.code]
    if (!action) {
      return false
    }

    action(node)
    event.preventDefault()
    return true
  }

  return function onKeyDown(event: KeyboardEvent) {
    if (options.isComposing()) {
      return
    }

    const textEditor = options.editor.textEditor
    const node = options.getEditingNode()
    if (!textEditor || !node) {
      return
    }

    const isMeta = event.metaKey || event.ctrlKey
    let textChanged = false

    if (event.code === "Escape") {
      options.editor.commitTextEdit()
      options.focusCanvas()
      event.preventDefault()
      return
    }

    if (event.code === "Enter") {
      options.insertText("\n", node)
      textChanged = true
    } else if (event.code === "Backspace" || event.code === "Delete") {
      extendSelectionForDeletion(event, textEditor)
      options.deleteText(node, event.code === "Delete")
      textChanged = true
    } else if (!handleNavigationKey(event, textEditor)) {
      if (!isMeta || !handleMetaKey(event, node)) {
        return
      }
      return
    }

    if (!textChanged) {
      options.editor.requestRender()
    }
    options.resetBlink()
    event.preventDefault()
  }
}
