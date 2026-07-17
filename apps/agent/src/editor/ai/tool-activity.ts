import type { LucideIcon } from "lucide-react"
import {
  Download,
  Eye,
  FileImage,
  Gauge,
  ImagePlus,
  Library,
  Paintbrush,
  PlugZap,
  RotateCcw,
  ScanSearch,
  Search,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Wrench,
} from "lucide-react"

export type AgentActivityCategory =
  | "system"
  | "inspect"
  | "search"
  | "create"
  | "edit"
  | "review"
  | "export"
  | "recovery"
  | "destructive"

export type ToolActivityPresentation = {
  category: AgentActivityCategory
  completeLabel: string
  icon: LucideIcon
  runningLabel: string
}

const CATEGORY_CLASSES: Record<AgentActivityCategory, string> = {
  system: "bg-agent-system/10 text-agent-system",
  inspect: "bg-agent-inspect/10 text-agent-inspect",
  search: "bg-agent-search/10 text-agent-search",
  create: "bg-agent-create/10 text-agent-create",
  edit: "bg-agent-edit/10 text-agent-edit",
  review: "bg-agent-review/10 text-agent-review",
  export: "bg-agent-export/10 text-agent-export",
  recovery: "bg-agent-recovery/10 text-agent-recovery",
  destructive: "bg-destructive/10 text-destructive",
}

const TOOL_PRESENTATIONS: Record<string, ToolActivityPresentation> = {
  ping: {
    category: "system",
    completeLabel: "Canvas bridge responded",
    icon: PlugZap,
    runningLabel: "Checking the canvas bridge",
  },
  server_info: {
    category: "system",
    completeLabel: "Connected to the canvas",
    icon: PlugZap,
    runningLabel: "Connecting to the canvas",
  },
  describe_scene: {
    category: "inspect",
    completeLabel: "Read the current design",
    icon: ScanSearch,
    runningLabel: "Reading the current design",
  },
  describe_selection: {
    category: "inspect",
    completeLabel: "Read the selected elements",
    icon: Eye,
    runningLabel: "Reading the selected elements",
  },
  get_image: {
    category: "inspect",
    completeLabel: "Loaded image context",
    icon: FileImage,
    runningLabel: "Loading image context",
  },
  get_node: {
    category: "inspect",
    completeLabel: "Inspected the element",
    icon: Eye,
    runningLabel: "Inspecting an element",
  },
  list_pages: {
    category: "inspect",
    completeLabel: "Read the document pages",
    icon: Library,
    runningLabel: "Reading the document pages",
  },
  search_icons: {
    category: "search",
    completeLabel: "Found icon options",
    icon: Search,
    runningLabel: "Searching for icons",
  },
  fetch_icons: {
    category: "search",
    completeLabel: "Loaded icon options",
    icon: Library,
    runningLabel: "Loading icon options",
  },
  list_fonts: {
    category: "search",
    completeLabel: "Checked available fonts",
    icon: Type,
    runningLabel: "Checking available fonts",
  },
  list_available_fonts: {
    category: "search",
    completeLabel: "Checked available fonts",
    icon: Type,
    runningLabel: "Checking available fonts",
  },
  render_design: {
    category: "create",
    completeLabel: "Created the editable design",
    icon: Shapes,
    runningLabel: "Building the editable design",
  },
  render: {
    category: "create",
    completeLabel: "Rendered the editable design",
    icon: Sparkles,
    runningLabel: "Rendering the editable design",
  },
  create_node: {
    category: "create",
    completeLabel: "Added an element",
    icon: Shapes,
    runningLabel: "Adding an element",
  },
  generate_vector_artwork: {
    category: "create",
    completeLabel: "Created custom vector artwork",
    icon: Sparkles,
    runningLabel: "Creating custom vector artwork",
  },
  import_svg_from_asset: {
    category: "create",
    completeLabel: "Placed editable vector artwork",
    icon: ImagePlus,
    runningLabel: "Placing editable vector artwork",
  },
  import_svg: {
    category: "create",
    completeLabel: "Imported vector artwork",
    icon: ImagePlus,
    runningLabel: "Importing vector artwork",
  },
  insert_icon: {
    category: "create",
    completeLabel: "Added an icon",
    icon: ImagePlus,
    runningLabel: "Adding an icon",
  },
  batch_update: {
    category: "edit",
    completeLabel: "Refined the design",
    icon: SlidersHorizontal,
    runningLabel: "Refining the design",
  },
  set_node_props: {
    category: "edit",
    completeLabel: "Updated the element",
    icon: SlidersHorizontal,
    runningLabel: "Updating an element",
  },
  set_fill: {
    category: "edit",
    completeLabel: "Adjusted the colors",
    icon: Paintbrush,
    runningLabel: "Adjusting the colors",
  },
  set_stroke: {
    category: "edit",
    completeLabel: "Adjusted the border",
    icon: Paintbrush,
    runningLabel: "Adjusting the border",
  },
  set_text: {
    category: "edit",
    completeLabel: "Updated the text",
    icon: Type,
    runningLabel: "Updating the text",
  },
  set_text_properties: {
    category: "edit",
    completeLabel: "Refined the typography",
    icon: Type,
    runningLabel: "Refining the typography",
  },
  set_font: {
    category: "edit",
    completeLabel: "Updated the font",
    icon: Type,
    runningLabel: "Updating the font",
  },
  set_text_resize: {
    category: "edit",
    completeLabel: "Adjusted the text frame",
    icon: Type,
    runningLabel: "Adjusting the text frame",
  },
  set_blend: {
    category: "edit",
    completeLabel: "Adjusted the blend mode",
    icon: Paintbrush,
    runningLabel: "Adjusting the blend mode",
  },
  set_effects: {
    category: "edit",
    completeLabel: "Applied visual effects",
    icon: Sparkles,
    runningLabel: "Applying visual effects",
  },
  set_image_fill: {
    category: "edit",
    completeLabel: "Updated the image",
    icon: ImagePlus,
    runningLabel: "Updating the image",
  },
  run_core_tool: {
    category: "edit",
    completeLabel: "Finished the canvas update",
    icon: SlidersHorizontal,
    runningLabel: "Updating the canvas",
  },
  analyze_colors: {
    category: "review",
    completeLabel: "Reviewed the color palette",
    icon: Paintbrush,
    runningLabel: "Reviewing the color palette",
  },
  analyze_typography: {
    category: "review",
    completeLabel: "Reviewed the typography",
    icon: Type,
    runningLabel: "Reviewing the typography",
  },
  analyze_spacing: {
    category: "review",
    completeLabel: "Reviewed spacing and alignment",
    icon: ScanSearch,
    runningLabel: "Reviewing spacing and alignment",
  },
  export_image: {
    category: "export",
    completeLabel: "Preview ready",
    icon: Download,
    runningLabel: "Rendering a preview",
  },
  undo_agent_action: {
    category: "recovery",
    completeLabel: "Undid the last agent action",
    icon: RotateCcw,
    runningLabel: "Undoing the last agent action",
  },
  delete_node: {
    category: "destructive",
    completeLabel: "Deleted the element",
    icon: Trash2,
    runningLabel: "Deleting an element",
  },
}

const RUNTIME_PRESENTATIONS: Record<string, ToolActivityPresentation> = {
  load_skill: {
    category: "system",
    completeLabel: "Applied the design playbook",
    icon: Library,
    runningLabel: "Loading the design playbook",
  },
  session_limit_continuation: {
    category: "system",
    completeLabel: "Continued the AI session",
    icon: Gauge,
    runningLabel: "Continuing the AI session",
  },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function humanizeToolName(toolName: string) {
  return toolName
    .replace(/[_-]+/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase())
}

function normalizePresentationKey(toolName: string) {
  return toolName
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
}

export function isSessionLimitContinuationTool(
  toolName: string,
  args?: unknown
) {
  return (
    normalizePresentationKey(getEffectiveToolName(toolName, args)) ===
    "session_limit_continuation"
  )
}

export function getBareToolName(toolName: string) {
  return toolName.split("__").at(-1) ?? toolName
}

export function getEffectiveToolName(toolName: string, args: unknown) {
  const bareName = getBareToolName(toolName)
  if (bareName !== "run_core_tool" || !isRecord(args)) {
    return bareName
  }

  return typeof args.toolName === "string" ? args.toolName : bareName
}

export function getToolActivityPresentation(toolName: string, args?: unknown) {
  const effectiveName = getEffectiveToolName(toolName, args)
  const presentation =
    TOOL_PRESENTATIONS[effectiveName] ??
    RUNTIME_PRESENTATIONS[normalizePresentationKey(effectiveName)]
  if (presentation) {
    return presentation
  }

  const readableName = humanizeToolName(effectiveName)
  return {
    category: "system",
    completeLabel: `Finished ${readableName}`,
    icon: Wrench,
    runningLabel: `Running ${readableName}`,
  } satisfies ToolActivityPresentation
}

export function getToolActivityColorClass(category: AgentActivityCategory) {
  return CATEGORY_CLASSES[category]
}

export const DESIGNER_TOOL_NAMES = Object.freeze(
  Object.keys(TOOL_PRESENTATIONS)
)
