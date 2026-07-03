import type { LayoutMode, SceneNode } from "@open-pencil/core/scene-graph"

export function isAutoLayoutMode(mode: LayoutMode) {
  return mode === "HORIZONTAL" || mode === "VERTICAL"
}

export function canHaveLayout(node: SceneNode | null | undefined) {
  return Boolean(
    node &&
    ["COMPONENT", "FRAME", "GROUP", "INSTANCE", "SECTION"].includes(node.type)
  )
}
