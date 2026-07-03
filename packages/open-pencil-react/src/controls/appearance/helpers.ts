import type { NodeType } from "@open-pencil/core/scene-graph"

const CORNER_RADIUS_NODE_TYPES = new Set<NodeType>([
  "COMPONENT",
  "FRAME",
  "INSTANCE",
  "RECTANGLE",
  "ROUNDED_RECTANGLE",
])

export function supportsCornerRadius(type: NodeType | null | undefined) {
  return Boolean(type && CORNER_RADIUS_NODE_TYPES.has(type))
}
