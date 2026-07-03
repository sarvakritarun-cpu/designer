import { useMemo, type ReactNode } from "react"

import { colorToCSS } from "@open-pencil/core/color"
import type { Fill } from "@open-pencil/core/scene-graph"

export type FillPickerCategory = "gradient" | "image" | "solid" | "unsupported"

export type FillPickerActions = {
  toGradient: () => void
  toImage: () => void
  toSolid: () => void
  update: (fill: Fill) => void
}

export type FillPickerRenderProps = {
  actions: FillPickerActions
  category: FillPickerCategory
  fill: Fill
  swatchBg: string
}

export type FillPickerRootProps = {
  children: (props: FillPickerRenderProps) => ReactNode
  fill: Fill
  onUpdate?: (fill: Fill) => void
}

const DEFAULT_LINEAR_GRADIENT_TRANSFORM = {
  m00: 1,
  m01: 0,
  m02: 0,
  m10: 0,
  m11: 0,
  m12: 0.5,
} satisfies NonNullable<Fill["gradientTransform"]>

function fillCategory(fill: Fill): FillPickerCategory {
  if (fill.type === "SOLID") {
    return "solid"
  }
  if (fill.type.startsWith("GRADIENT")) {
    return "gradient"
  }
  if (fill.type === "IMAGE") {
    return "image"
  }
  return "unsupported"
}

function fillSwatch(fill: Fill) {
  if (fill.type === "SOLID") {
    return colorToCSS({ ...fill.color, a: fill.color.a * fill.opacity })
  }
  if (fill.gradientStops?.length) {
    const stops = fill.gradientStops
      .map(
        (stop) =>
          `${colorToCSS(stop.color)} ${Math.round(stop.position * 100)}%`
      )
      .join(", ")
    return `linear-gradient(90deg, ${stops})`
  }
  if (fill.type === "IMAGE") {
    return "linear-gradient(135deg, #d4d4d8, #71717a)"
  }
  return "transparent"
}

export function FillPickerRoot({
  children,
  fill,
  onUpdate,
}: FillPickerRootProps) {
  const category = fillCategory(fill)
  const swatchBg = fillSwatch(fill)
  const actions = useMemo<FillPickerActions>(
    () => ({
      toGradient() {
        onUpdate?.({
          ...fill,
          gradientStops: [
            { color: fill.color, position: 0 },
            { color: { ...fill.color, a: 0 }, position: 1 },
          ],
          gradientTransform:
            fill.gradientTransform ?? DEFAULT_LINEAR_GRADIENT_TRANSFORM,
          type: "GRADIENT_LINEAR",
        })
      },
      toImage() {
        onUpdate?.({ ...fill, type: "IMAGE" })
      },
      toSolid() {
        onUpdate?.({ ...fill, type: "SOLID" })
      },
      update: (nextFill) => onUpdate?.(nextFill),
    }),
    [fill, onUpdate]
  )

  return children({ actions, category, fill, swatchBg })
}
