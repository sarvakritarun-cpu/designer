import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

type TextClipboardOptions = {
  editor: Editor
  insertText: (text: string, node: SceneNode) => void
  deleteText: (node: SceneNode, forward: boolean) => void
  resetBlink: () => void
}

function writeClipboardText(text: string) {
  const clipboard = navigator.clipboard
  if (!clipboard?.writeText) {
    return
  }

  void clipboard.writeText(text).catch(() => {})
}

export function createTextClipboardActions({
  editor,
  insertText,
  deleteText,
  resetBlink,
}: TextClipboardOptions) {
  function handleCopy() {
    const textEditor = editor.textEditor
    if (!textEditor) {
      return
    }

    const text = textEditor.getSelectedText()
    if (text) {
      writeClipboardText(text)
    }
  }

  function handleCut(node: SceneNode | null) {
    const textEditor = editor.textEditor
    if (!textEditor || !node) {
      return
    }

    const text = textEditor.getSelectedText()
    if (!text) {
      return
    }

    writeClipboardText(text)
    deleteText(node, false)
    resetBlink()
  }

  async function handlePaste(node: SceneNode | null) {
    const textEditor = editor.textEditor
    const clipboard = navigator.clipboard
    if (!textEditor || !node || !clipboard?.readText) {
      return
    }

    try {
      const text = await clipboard.readText()
      if (text) {
        insertText(text, node)
        resetBlink()
      }
    } catch {
      // Browsers can reject async clipboard access outside trusted gestures.
    }
  }

  return { handleCopy, handleCut, handlePaste }
}
