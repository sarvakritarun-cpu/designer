import { useEffect, useMemo, useRef, type RefObject } from "react"

import { useEditor } from "../../editor/context"
import { useEditorVersion } from "../../editor/store"
import { createTextClipboardActions } from "./clipboard"
import { createCaretBlink, createTextEditActions } from "./editing"
import { createTextFormattingActions } from "./formatting"
import {
  focusTextAreaOnCanvasPointerDown,
  useTextEditingSession,
} from "./textarea"

export type UseTextEditOptions = {
  enabled?: boolean
}

export type UseTextEditReturn = {
  textareaRef: RefObject<HTMLTextAreaElement | null>
}

export function useTextEdit(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  options?: UseTextEditOptions
): UseTextEditReturn {
  const editor = useEditor()
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  useEditorVersion()

  const caretBlink = useMemo(() => createCaretBlink(editor), [editor])
  const textActions = useMemo(() => createTextEditActions(editor), [editor])
  const formatting = useMemo(
    () => createTextFormattingActions(editor),
    [editor]
  )
  const textClipboard = useMemo(
    () =>
      createTextClipboardActions({
        editor,
        insertText: textActions.insertText,
        deleteText: textActions.deleteText,
        resetBlink: caretBlink.resetBlink,
      }),
    [
      caretBlink.resetBlink,
      editor,
      textActions.deleteText,
      textActions.insertText,
    ]
  )

  useTextEditingSession({
    canvasRef,
    editor,
    textareaRef,
    editingTextId:
      options?.enabled === false ? null : editor.state.editingTextId,
    resetBlink: caretBlink.resetBlink,
    stopBlink: caretBlink.stopBlink,
    getEditingNode: textActions.getEditingNode,
    insertText: textActions.insertText,
    replaceComposedText: textActions.replaceComposedText,
    restoreComposition: textActions.restoreComposition,
    finishComposition: textActions.finishComposition,
    deleteText: textActions.deleteText,
    handleCopy: textClipboard.handleCopy,
    handleCut: textClipboard.handleCut,
    handlePaste: textClipboard.handlePaste,
    toggleBold: formatting.toggleBold,
    toggleItalic: formatting.toggleItalic,
    toggleUnderline: formatting.toggleUnderline,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || options?.enabled === false) {
      return undefined
    }

    function handleMouseDown() {
      focusTextAreaOnCanvasPointerDown(textareaRef, editor)
    }

    canvas.addEventListener("mousedown", handleMouseDown)
    return () => {
      canvas.removeEventListener("mousedown", handleMouseDown)
    }
  }, [canvasRef, editor, options?.enabled])

  return { textareaRef }
}
