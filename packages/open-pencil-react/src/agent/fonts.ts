import type {
  SceneGraph,
  SceneNode,
  StyleRun,
} from "@open-pencil/core/scene-graph"

export const SUPPORTED_AGENT_FONT_FAMILY = "Inter"
export const SUPPORTED_AGENT_FONT_FAMILIES = [SUPPORTED_AGENT_FONT_FAMILY]
export const SUPPORTED_AGENT_FONT_WEIGHTS = [400, 500, 600, 700, 800]
export const SUPPORTED_AGENT_FONT_STYLES = [
  "Regular",
  "Medium",
  "SemiBold",
  "Semi Bold",
  "Bold",
  "ExtraBold",
  "Extra Bold",
]

const SUPPORTED_AGENT_FONT_FAMILY_SET = new Set(SUPPORTED_AGENT_FONT_FAMILIES)
const SUPPORTED_AGENT_FONT_WEIGHT_SET = new Set(SUPPORTED_AGENT_FONT_WEIGHTS)
const SUPPORTED_AGENT_FONT_STYLE_SET = new Set(SUPPORTED_AGENT_FONT_STYLES)

export function isSupportedAgentFontFamily(family: string) {
  return SUPPORTED_AGENT_FONT_FAMILY_SET.has(family)
}

export function isSupportedAgentFontWeight(weight: number) {
  return SUPPORTED_AGENT_FONT_WEIGHT_SET.has(weight)
}

export function isSupportedAgentFontStyle(style: string) {
  return (
    SUPPORTED_AGENT_FONT_STYLE_SET.has(style) &&
    !style.toLowerCase().includes("italic")
  )
}

function sanitizeStyleRuns(styleRuns: StyleRun[]) {
  let changedAnyRun = false
  const nextRuns = styleRuns.map((run) => {
    let changedRun = false
    const nextStyle = { ...run.style }
    if (
      nextStyle.fontFamily !== undefined &&
      !isSupportedAgentFontFamily(nextStyle.fontFamily)
    ) {
      nextStyle.fontFamily = SUPPORTED_AGENT_FONT_FAMILY
      changedRun = true
    }
    if (
      nextStyle.fontWeight !== undefined &&
      !isSupportedAgentFontWeight(nextStyle.fontWeight)
    ) {
      nextStyle.fontWeight = 400
      changedRun = true
    }
    if (nextStyle.italic) {
      nextStyle.italic = false
      changedRun = true
    }
    changedAnyRun ||= changedRun
    return changedRun ? { ...run, style: nextStyle } : run
  })

  return changedAnyRun ? nextRuns : styleRuns
}

function sanitizeTextNode(node: SceneNode) {
  if (node.type !== "TEXT") return null

  const patch: Partial<SceneNode> = {}
  if (!isSupportedAgentFontFamily(node.fontFamily)) {
    patch.fontFamily = SUPPORTED_AGENT_FONT_FAMILY
  }
  if (!isSupportedAgentFontWeight(node.fontWeight)) {
    patch.fontWeight = 400
  }
  if (node.italic) {
    patch.italic = false
  }

  const styleRuns = sanitizeStyleRuns(node.styleRuns)
  if (styleRuns !== node.styleRuns) {
    patch.styleRuns = styleRuns
  }

  return Object.keys(patch).length > 0 ? patch : null
}

export function sanitizeUnsupportedAgentFonts(graph: SceneGraph) {
  let changedCount = 0
  for (const node of graph.getAllNodes()) {
    const patch = sanitizeTextNode(node)
    if (!patch) continue
    graph.updateNode(node.id, patch)
    changedCount += 1
  }
  return changedCount
}
