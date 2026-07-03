import type { ReactNode } from "react"

import {
  useFontPicker,
  type FontAccessController,
  type FontFamilyOption,
} from "./useFontPicker"

export type FontPickerActions = ReturnType<typeof useFontPicker>["actions"]

export type FontPickerRenderProps = {
  accessState: ReturnType<typeof useFontPicker>["accessState"]
  actions: FontPickerActions
  families: FontFamilyOption[]
  filtered: FontFamilyOption[]
  loading: boolean
  open: boolean
  searchTerm: string
  value: string
}

export type FontPickerRootProps = {
  children: (props: FontPickerRenderProps) => ReactNode
  defaultOpen?: boolean
  emptyFontsHint?: string
  emptyFontsText?: string
  emptySearchText?: string
  listFamilies: () => Promise<string[] | FontFamilyOption[]>
  localFontAccess?: FontAccessController
  onOpenChange?: (open: boolean) => void
  onSelect?: (family: string) => void
  open?: boolean
  value: string
}

export function FontPickerRoot({
  children,
  defaultOpen,
  listFamilies,
  localFontAccess,
  onOpenChange,
  onSelect,
  open,
  value,
}: FontPickerRootProps) {
  const state = useFontPicker({
    defaultOpen,
    listFamilies,
    localFontAccess,
    onOpenChange,
    onSelect,
    open,
    value,
  })

  return children(state)
}
