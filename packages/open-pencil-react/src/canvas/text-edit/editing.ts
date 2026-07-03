import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"
import {
  adjustRunsForDelete,
  adjustRunsForInsert,
} from "@open-pencil/core/text"

const CARET_BLINK_MS = 530

export function createCaretBlink(editor: Editor) {
  let intervalId: number | null = null

  function stopBlink() {
    if (intervalId !== null) {
      window.clearInterval(intervalId)
      intervalId = null
    }
  }

  function resetBlink() {
    if (editor.textEditor) {
      editor.textEditor.caretVisible = true
    }

    stopBlink()
    intervalId = window.setInterval(() => {
      if (!editor.textEditor) {
        return
      }

      editor.textEditor.caretVisible = !editor.textEditor.caretVisible
      editor.requestRepaint()
    }, CARET_BLINK_MS)

    editor.requestRepaint()
  }

  return { resetBlink, stopBlink }
}

type TextCompositionOptions = {
  getTextArea: () => HTMLTextAreaElement | null
  getEditingNode: () => SceneNode | null
  insertText: (text: string, node: SceneNode) => void
  replaceComposedText: (text: string, node: SceneNode) => void
  restoreComposition: (node: SceneNode) => void
  finishComposition: () => void
  resetBlink: () => void
}

export function createTextCompositionHandlers({
  getTextArea,
  getEditingNode,
  insertText,
  replaceComposedText,
  restoreComposition,
  finishComposition,
  resetBlink,
}: TextCompositionOptions) {
  let isComposing = false
  let skipCommittedInput: { text: string; until: number } | null = null

  function onCompositionStart() {
    isComposing = true
    skipCommittedInput = null
  }

  function updateComposition(text: string) {
    const node = getEditingNode()
    if (!node) {
      return
    }

    replaceComposedText(text, node)
    resetBlink()
  }

  function onCompositionUpdate(event: CompositionEvent) {
    if (!isComposing) {
      return
    }

    updateComposition(event.data)
  }

  function onCompositionEnd(event: CompositionEvent) {
    const textarea = getTextArea()
    const finalText = textarea?.value || event.data || ""
    isComposing = false
    const node = getEditingNode()

    if (!node) {
      finishComposition()
      return
    }

    if (finalText) {
      replaceComposedText(finalText, node)
      finishComposition()
      skipCommittedInput = { text: finalText, until: Date.now() + 250 }
    } else {
      restoreComposition(node)
      finishComposition()
    }

    if (textarea) {
      textarea.value = ""
    }
    resetBlink()
  }

  function onInput() {
    const textarea = getTextArea()
    if (!textarea) {
      return
    }

    if (isComposing) {
      updateComposition(textarea.value)
      return
    }

    const text = textarea.value
    if (!text) {
      return
    }

    if (
      skipCommittedInput &&
      text === skipCommittedInput.text &&
      Date.now() <= skipCommittedInput.until
    ) {
      textarea.value = ""
      skipCommittedInput = null
      return
    }

    skipCommittedInput = null
    textarea.value = ""

    const node = getEditingNode()
    if (!node) {
      return
    }

    insertText(text, node)
    resetBlink()
  }

  function resetComposition() {
    isComposing = false
    skipCommittedInput = null
    finishComposition()
  }

  return {
    isComposing: () => isComposing,
    onCompositionStart,
    onCompositionUpdate,
    onCompositionEnd,
    onInput,
    resetComposition,
  }
}

export function createTextEditActions(editor: Editor) {
  function getEditingNode() {
    const id = editor.state.editingTextId
    if (!id) {
      return null
    }

    return editor.graph.getNode(id) ?? null
  }

  function syncText(
    nodeId: string,
    text: string,
    runs?: SceneNode["styleRuns"]
  ) {
    const changes: Partial<SceneNode> = { text }
    if (runs !== undefined) {
      changes.styleRuns = runs
    }

    editor.graph.updateNode(nodeId, changes)
    const updated = editor.graph.getNode(nodeId)
    if (updated) {
      editor.textEditor?.rebuildParagraph(updated)
    }
    editor.requestRender()
  }

  function insertText(text: string, node: SceneNode) {
    const textEditor = editor.textEditor
    if (!textEditor) {
      return
    }

    const range = textEditor.getSelectionRange()
    let runs = node.styleRuns
    if (range) {
      runs = adjustRunsForDelete(runs, range[0], range[1] - range[0])
      runs = adjustRunsForInsert(runs, range[0], text.length)
    } else {
      runs = adjustRunsForInsert(
        runs,
        textEditor.state?.cursor ?? 0,
        text.length
      )
    }

    textEditor.insert(text, node)
    syncText(node.id, textEditor.state?.text ?? "", runs)
  }

  type CompositionDraft = {
    baseText: string
    baseRuns: SceneNode["styleRuns"]
    cursor: number
    end: number
    selectionAnchor: number | null
    start: number
  }

  let compositionDraft: CompositionDraft | null = null

  function ensureCompositionDraft(node: SceneNode): CompositionDraft | null {
    const textEditor = editor.textEditor
    const state = textEditor?.state
    if (!textEditor || !state) {
      return null
    }
    if (compositionDraft) {
      return compositionDraft
    }

    const range = textEditor.getSelectionRange()
    const start = range?.[0] ?? state.cursor
    const end = range?.[1] ?? state.cursor
    compositionDraft = {
      baseText: state.text,
      baseRuns: node.styleRuns,
      cursor: state.cursor,
      end,
      selectionAnchor: state.selectionAnchor,
      start,
    }

    return compositionDraft
  }

  function replaceComposedText(text: string, node: SceneNode) {
    const textEditor = editor.textEditor
    const state = textEditor?.state
    const draft = ensureCompositionDraft(node)
    if (!textEditor || !state || !draft) {
      return
    }

    state.text =
      draft.baseText.slice(0, draft.start) +
      text +
      draft.baseText.slice(draft.end)
    state.cursor = draft.start + text.length
    state.selectionAnchor = null

    let runs = adjustRunsForDelete(
      draft.baseRuns,
      draft.start,
      draft.end - draft.start
    )
    runs = adjustRunsForInsert(runs, draft.start, text.length)
    syncText(node.id, state.text, runs)
  }

  function restoreComposition(node: SceneNode) {
    const state = editor.textEditor?.state
    if (!state || !compositionDraft) {
      return
    }

    state.text = compositionDraft.baseText
    state.cursor = compositionDraft.cursor
    state.selectionAnchor = compositionDraft.selectionAnchor
    syncText(node.id, compositionDraft.baseText, compositionDraft.baseRuns)
    compositionDraft = null
  }

  function finishComposition() {
    compositionDraft = null
  }

  function deleteText(node: SceneNode, forward: boolean) {
    const textEditor = editor.textEditor
    if (!textEditor) {
      return
    }

    const range = textEditor.getSelectionRange()
    let runs = node.styleRuns
    if (range) {
      runs = adjustRunsForDelete(runs, range[0], range[1] - range[0])
    } else if (
      forward &&
      textEditor.state &&
      textEditor.state.cursor < node.text.length
    ) {
      runs = adjustRunsForDelete(runs, textEditor.state.cursor, 1)
    } else if (!forward && textEditor.state && textEditor.state.cursor > 0) {
      runs = adjustRunsForDelete(runs, textEditor.state.cursor - 1, 1)
    }

    if (forward) {
      textEditor.delete(node)
    } else {
      textEditor.backspace(node)
    }
    syncText(node.id, textEditor.state?.text ?? "", runs)
  }

  return {
    getEditingNode,
    insertText,
    replaceComposedText,
    restoreComposition,
    finishComposition,
    deleteText,
  }
}
