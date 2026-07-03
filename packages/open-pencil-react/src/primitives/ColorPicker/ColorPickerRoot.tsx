import { useMemo, useState, type ReactNode } from "react"

import { colorToCSS } from "@open-pencil/core/color"
import type { Color } from "@open-pencil/core/scene-graph"

export type ColorPickerActions = {
  close: () => void
  open: () => void
  setOpen: (open: boolean) => void
  toggle: () => void
  update: (color: Color) => void
}

export type ColorPickerRenderProps = {
  actions: ColorPickerActions
  color: Color
  open: boolean
  swatchBg: string
}

export type ColorPickerRootProps = {
  children: (props: ColorPickerRenderProps) => ReactNode
  color: Color
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onUpdate?: (color: Color) => void
  open?: boolean
}

export function ColorPickerRoot({
  children,
  color,
  defaultOpen = false,
  onOpenChange,
  onUpdate,
  open,
}: ColorPickerRootProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const activeOpen = open ?? internalOpen
  const swatchBg = colorToCSS(color)

  function setOpen(nextOpen: boolean) {
    setInternalOpen(nextOpen)
    onOpenChange?.(nextOpen)
  }

  const actions = useMemo<ColorPickerActions>(
    () => ({
      close: () => setOpen(false),
      open: () => setOpen(true),
      setOpen,
      toggle: () => setOpen(!activeOpen),
      update: (nextColor) => onUpdate?.(nextColor),
    }),
    [activeOpen, onUpdate]
  )

  return children({ actions, color, open: activeOpen, swatchBg })
}
