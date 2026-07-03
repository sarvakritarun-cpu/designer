import type { EditorCommandId, EditorCommandMenuItem } from "../commands"
import {
  EDIT_MENU_COMMAND_GROUPS,
  OBJECT_MENU_COMMAND_GROUPS,
  VIEW_MENU_COMMANDS,
} from "./command-groups"
import type { MenuEntry } from "./types"

type CommandMenuItem = (id: EditorCommandId) => EditorCommandMenuItem

function commandGroupEntries(
  commandMenuItem: CommandMenuItem,
  groups: ReadonlyArray<ReadonlyArray<EditorCommandId>>
): MenuEntry[] {
  const entries: MenuEntry[] = []
  for (const [index, group] of groups.entries()) {
    if (index > 0) {
      entries.push({ separator: true })
    }
    entries.push(...group.map((id) => commandMenuItem(id)))
  }
  return entries
}

export function buildEditMenu(commandMenuItem: CommandMenuItem): MenuEntry[] {
  return commandGroupEntries(commandMenuItem, EDIT_MENU_COMMAND_GROUPS)
}

export function buildViewMenu(commandMenuItem: CommandMenuItem): MenuEntry[] {
  return VIEW_MENU_COMMANDS.map((id) => commandMenuItem(id))
}

export function buildObjectMenu(commandMenuItem: CommandMenuItem): MenuEntry[] {
  return commandGroupEntries(commandMenuItem, OBJECT_MENU_COMMAND_GROUPS)
}
