import { useMemo, type ReactNode } from "react"

import { colorToHexRaw, parseColor } from "@open-pencil/core/color"
import type { Color } from "@open-pencil/core/scene-graph"

export type ColorInputActions = {
  updateColor: (color: Color) => void
  updateFromHex: (value: string) => void
}

export type ColorInputRenderProps = {
  actions: ColorInputActions
  color: Color
  editable: boolean
  hex: string
  okhcl: unknown
}

export type ColorInputRootProps = {
  children: (props: ColorInputRenderProps) => ReactNode
  color: Color
  editable?: boolean
  okhcl?: unknown
  onUpdate?: (color: Color) => void
}

export function ColorInputRoot({
  children,
  color,
  editable = false,
  okhcl = null,
  onUpdate,
}: ColorInputRootProps) {
  const hex = colorToHexRaw(color)
  const actions = useMemo<ColorInputActions>(
    () => ({
      updateColor: (nextColor) => onUpdate?.(nextColor),
      updateFromHex(value) {
        try {
          const parsed = parseColor(value.startsWith("#") ? value : `#${value}`)
          onUpdate?.({ ...parsed, a: color.a })
        } catch {
          // Invalid user input is ignored to keep the primitive renderless.
        }
      },
    }),
    [color.a, onUpdate]
  )

  return children({ actions, color, editable, hex, okhcl })
}
