import type { EditorCommandMapOptions } from "./context"
import type { EditorCommand } from "./types"

type EditCommandId = "edit.undo" | "edit.redo"

export function createEditCommands({
  capabilities,
  editor,
  messages: t,
}: EditorCommandMapOptions): Record<EditCommandId, EditorCommand> {
  return {
    "edit.undo": {
      id: "edit.undo",
      label: t.undo,
      enabled: capabilities.canUndo,
      run: () => editor.undoAction(),
    },
    "edit.redo": {
      id: "edit.redo",
      label: t.redo,
      enabled: capabilities.canRedo,
      run: () => editor.redoAction(),
    },
  }
}
