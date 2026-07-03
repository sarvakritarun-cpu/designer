import { useEffect } from "react"

import { useEditor } from "../context"
import { matchesKeybinding } from "./keybinding"
import { EDITOR_COMMAND_METADATA } from "./registry"
import { useEditorCommands } from "./use"

export type UseEditorShortcutsOptions = {
  enabled?: boolean
  target?: Window | Document | HTMLElement | null
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  )
}

export function useEditorShortcuts(options?: UseEditorShortcutsOptions) {
  const editor = useEditor()
  const { runCommand } = useEditorCommands()

  useEffect(() => {
    if (options?.enabled === false) {
      return undefined
    }

    const target = options?.target ?? window

    function handleKeyDown(event: KeyboardEvent) {
      if (isEditableTarget(event.target) || editor.state.editingTextId) {
        return
      }

      for (const [id, metadata] of Object.entries(EDITOR_COMMAND_METADATA)) {
        if (!matchesKeybinding(event, metadata.keybinding)) {
          continue
        }

        if (runCommand(id as keyof typeof EDITOR_COMMAND_METADATA)) {
          event.preventDefault()
        }
        return
      }
    }

    target.addEventListener("keydown", handleKeyDown as EventListener)
    return () => {
      target.removeEventListener("keydown", handleKeyDown as EventListener)
    }
  }, [editor, options?.enabled, options?.target, runCommand])
}
