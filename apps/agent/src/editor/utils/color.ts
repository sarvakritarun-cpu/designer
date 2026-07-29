import type { Color, Fill, Stroke } from "@open-pencil/core/scene-graph"

export function solidFill(r: number, g: number, b: number, a = 1): Fill {
  return {
    type: "SOLID",
    color: { r, g, b, a },
    opacity: 1,
    visible: true,
  }
}

export function solidStroke(r: number, g: number, b: number, a = 1): Stroke {
  return {
    color: { r, g, b, a },
    opacity: 1,
    visible: true,
    weight: 3,
    align: "INSIDE",
  }
}

export function cssColor(color: Color) {
  const alpha = Number.isFinite(color.a) ? color.a : 1

  return `rgba(${Math.round(color.r * 255)}, ${Math.round(
    color.g * 255
  )}, ${Math.round(color.b * 255)}, ${alpha})`
}
