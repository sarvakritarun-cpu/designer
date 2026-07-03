import type { ComponentType } from "react"

export type EditorCommandId =
  | "edit.undo"
  | "edit.redo"
  | "selection.selectAll"
  | "selection.duplicate"
  | "selection.delete"
  | "selection.group"
  | "selection.frameSelection"
  | "selection.ungroup"
  | "selection.createComponent"
  | "selection.createComponentSet"
  | "selection.createInstance"
  | "selection.detachInstance"
  | "selection.goToMainComponent"
  | "selection.wrapInAutoLayout"
  | "selection.bringToFront"
  | "selection.sendToBack"
  | "selection.toggleVisibility"
  | "selection.toggleLock"
  | "selection.flipHorizontal"
  | "selection.flipVertical"
  | "selection.booleanUnion"
  | "selection.booleanSubtract"
  | "selection.booleanIntersect"
  | "selection.booleanExclude"
  | "selection.flatten"
  | "selection.outlineText"
  | "selection.outlineStroke"
  | "selection.moveToPage"
  | "view.zoom100"
  | "view.zoomFit"
  | "view.zoomSelection"

export type EditorCommand = {
  enabled: boolean
  id: EditorCommandId
  label: string
  run: () => void
}

export type EditorCommandMenuItem = {
  action?: () => void
  checked?: boolean
  disabled?: boolean
  icon?: ComponentType
  id?: EditorCommandId
  label: string
  onCheckedChange?: (checked: boolean) => void
  shortcut?: string
}

export type EditorCommandMenuSeparator = {
  separator: true
}

export type EditorCommandMenuEntry =
  EditorCommandMenuItem | EditorCommandMenuSeparator
