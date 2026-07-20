export type AIGenerationStage =
  "preparing" | "researching" | "building" | "imagery" | "styling" | "reviewing"

export type AIGenerationStatus =
  "idle" | "running" | "complete" | "failed" | "cancelled"

export type AIGenerationState = {
  errorMessage: string | null
  followEnabled: boolean
  ghostFading: boolean
  hasCanvasMutation: boolean
  showGhost: boolean
  stage: AIGenerationStage
  status: AIGenerationStatus
}

export const INITIAL_AI_GENERATION_STATE: AIGenerationState = {
  errorMessage: null,
  followEnabled: true,
  ghostFading: false,
  hasCanvasMutation: false,
  showGhost: false,
  stage: "preparing",
  status: "idle",
}

const NON_DESIGN_PROMPT =
  /^\s*(?:hi|hello|hey|thanks|thank you|what can you do|help)\s*[!?.]*\s*$/i

export function shouldShowGenerationGhost({
  attachmentCount,
  canvasNodeCount,
  prompt,
}: {
  attachmentCount: number
  canvasNodeCount: number
  prompt: string
}) {
  if (canvasNodeCount > 0) return false
  if (attachmentCount > 0) return true
  return !NON_DESIGN_PROMPT.test(prompt)
}

function normalizeToolName(toolName: string) {
  return toolName.trim().split("__").at(-1)?.toLowerCase() ?? ""
}

export function getGenerationStageForTool(toolName: string): AIGenerationStage {
  const normalized = normalizeToolName(toolName)

  if (
    normalized === "web_search" ||
    normalized === "web_fetch" ||
    normalized === "search_images" ||
    normalized === "find_and_import_image" ||
    normalized === "import_pexels_image" ||
    normalized === "search_icons" ||
    normalized === "fetch_icons" ||
    normalized === "list_fonts" ||
    normalized === "list_available_fonts"
  ) {
    return "researching"
  }

  if (
    normalized === "set_image_fill" ||
    normalized === "set_image_fill_from_asset" ||
    normalized === "generate_vector_artwork" ||
    normalized === "get_image"
  ) {
    return "imagery"
  }

  if (
    normalized === "render_design" ||
    normalized === "render" ||
    normalized === "create_node" ||
    normalized === "import_svg_from_asset" ||
    normalized === "import_svg" ||
    normalized === "insert_icon"
  ) {
    return "building"
  }

  if (
    normalized.startsWith("analyze_") ||
    normalized === "validate_design" ||
    normalized === "export_image"
  ) {
    return "reviewing"
  }

  if (
    normalized === "batch_update" ||
    normalized === "run_core_tool" ||
    normalized.startsWith("set_") ||
    normalized === "delete_node" ||
    normalized === "undo_agent_action"
  ) {
    return "styling"
  }

  return "preparing"
}

export const AI_GENERATION_STAGE_LABELS: Record<AIGenerationStage, string> = {
  preparing: "Understanding your request",
  researching: "Finding the right references",
  building: "Building the layout",
  imagery: "Adding imagery",
  styling: "Refining the design",
  reviewing: "Polishing the final details",
}
