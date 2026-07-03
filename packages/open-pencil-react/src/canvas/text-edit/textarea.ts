import { useEffect, type RefObject } from "react"

import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import { createTextCompositionHandlers } from "./editing"
import { createTextKeyDownHandler } from "./keyboard"

export function createHiddenTextArea() {
  const textarea = document.createElement("textarea")
  textarea.setAttribute("aria-hidden", "true")
  textarea.tabIndex = -1
  Object.assign(textarea.style, {
    height: "1px",
    left: "0",
    opacity: "0",
    position: "fixed",
    top: "0",
    width: "1px",
  })
  document.body.appendChild(textarea)
  return textarea
}

export function focusTextAreaOnCanvasPointerDown(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  editor: Editor
) {
  if (editor.state.editingTextId && textareaRef.current) {
    requestAnimationFrame(() => textareaRef.current?.focus())
  }
}

type TextEditingSessionOptions = {
  canvasRef: RefObject<HTMLCanvasElement | null>
  editor: Editor
  textareaRef: RefObject<HTMLTextAreaElement | null>
  editingTextId: string | null
  resetBlink: () => void
  stopBlink: () => void
  getEditingNode: () => SceneNode | null
  insertText: (text: string, node: SceneNode) => void
  replaceComposedText: (text: string, node: SceneNode) => void
  restoreComposition: (node: SceneNode) => void
  finishComposition: () => void
  deleteText: (node: SceneNode, forward: boolean) => void
  handleCopy: () => void
  handleCut: (node: SceneNode | null) => void
  handlePaste: (node: SceneNode | null) => Promise<void>
  toggleBold: (node: SceneNode) => void
  toggleItalic: (node: SceneNode) => void
  toggleUnderline: (node: SceneNode) => void
}

export function useTextEditingSession({
  canvasRef,
  deleteText,
  editor,
  editingTextId,
  finishComposition,
  getEditingNode,
  handleCopy,
  handleCut,
  handlePaste,
  insertText,
  replaceComposedText,
  resetBlink,
  restoreComposition,
  stopBlink,
  textareaRef,
  toggleBold,
  toggleItalic,
  toggleUnderline,
}: TextEditingSessionOptions) {
  useEffect(() => {
    if (!editingTextId) {
      return undefined
    }

    const composition = createTextCompositionHandlers({
      getTextArea: () => textareaRef.current,
      getEditingNode,
      insertText,
      replaceComposedText,
      restoreComposition,
      finishComposition,
      resetBlink,
    })
    const onKeyDown = createTextKeyDownHandler({
      editor,
      focusCanvas: () => canvasRef.current?.focus(),
      getEditingNode,
      isComposing: composition.isComposing,
      insertText,
      deleteText,
      resetBlink,
      handleCopy,
      handleCut,
      handlePaste,
      toggleBold,
      toggleItalic,
      toggleUnderline,
    })
    const textarea = createHiddenTextArea()
    textareaRef.current = textarea
    textarea.addEventListener(
      "compositionstart",
      composition.onCompositionStart
    )
    textarea.addEventListener(
      "compositionupdate",
      composition.onCompositionUpdate
    )
    textarea.addEventListener("compositionend", composition.onCompositionEnd)
    textarea.addEventListener("input", composition.onInput)
    textarea.addEventListener("keydown", onKeyDown)
    textarea.focus()
    resetBlink()

    return () => {
      textarea.removeEventListener(
        "compositionstart",
        composition.onCompositionStart
      )
      textarea.removeEventListener(
        "compositionupdate",
        composition.onCompositionUpdate
      )
      textarea.removeEventListener(
        "compositionend",
        composition.onCompositionEnd
      )
      textarea.removeEventListener("input", composition.onInput)
      textarea.removeEventListener("keydown", onKeyDown)
      stopBlink()
      composition.resetComposition()
      if (textareaRef.current === textarea) {
        textareaRef.current = null
      }
      textarea.remove()
    }
  }, [
    canvasRef,
    deleteText,
    editor,
    editingTextId,
    finishComposition,
    getEditingNode,
    handleCopy,
    handleCut,
    handlePaste,
    insertText,
    replaceComposedText,
    resetBlink,
    restoreComposition,
    stopBlink,
    textareaRef,
    toggleBold,
    toggleItalic,
    toggleUnderline,
  ])
}
