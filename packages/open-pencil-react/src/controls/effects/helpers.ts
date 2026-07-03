import type { Effect } from "@open-pencil/core/scene-graph"

export const DEFAULT_EFFECT: Effect = {
  color: { r: 0, g: 0, b: 0, a: 0.25 },
  offset: { x: 0, y: 4 },
  radius: 12,
  spread: 0,
  type: "DROP_SHADOW",
  visible: true,
}
