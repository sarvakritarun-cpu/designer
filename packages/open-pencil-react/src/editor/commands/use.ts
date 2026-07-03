import { useMemo } from "react"

import { useCommandMessages } from "../../i18n"
import { useEditor } from "../context"
import { useSelectionCapabilities } from "../selection-capabilities"
import { useSelectionState } from "../selection-state"
import { useEditorVersion } from "../store"
import { createEditorCommandActions } from "./actions"
import { createEditorCommandMap } from "./definitions"
import type { EditorCommandId } from "./types"

export function useEditorCommands() {
  const editor = useEditor()
  useEditorVersion()
  const selection = useSelectionState()
  const capabilities = useSelectionCapabilities()
  const messages = useCommandMessages()
  const otherPages = editor.graph
    .getPages()
    .filter((page) => page.id !== editor.state.currentPageId)
    .map((page) => ({ id: page.id, name: page.name }))

  function moveSelectionToPage(pageId: string) {
    if (!capabilities.canMoveToPage) {
      return
    }
    editor.moveToPage(pageId)
  }

  const commands = createEditorCommandMap({
    capabilities,
    editor,
    messages,
    moveSelectionToPage,
    otherPages,
    selection,
  })

  return useMemo(
    () => ({
      commands,
      moveSelectionToPage,
      otherPages,
      ...createEditorCommandActions(commands),
    }),
    [commands, moveSelectionToPage, otherPages]
  )
}

export function useEditorCommand(id: EditorCommandId) {
  return useEditorCommands().getCommand(id)
}
