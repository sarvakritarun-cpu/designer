import type { ComponentType } from "react"

import type { EditorCommandId } from "../commands"

export type MenuActionNode = {
  action?: () => void
  checked?: boolean
  disabled?: boolean
  icon?: ComponentType
  id?: EditorCommandId
  label: string
  onCheckedChange?: (checked: boolean) => void
  separator?: false
  shortcut?: string
  sub?: MenuEntry[]
  testId?: string
}

export type MenuSeparatorNode = {
  separator: true
}

export type MenuEntry = MenuActionNode | MenuSeparatorNode
