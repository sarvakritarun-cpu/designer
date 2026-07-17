import { describe, expect, it } from "vitest"

import {
  DESIGNER_TOOL_NAMES,
  getEffectiveToolName,
  getToolActivityPresentation,
} from "./tool-activity"

const EXPECTED_DESIGNER_TOOLS = [
  "ping",
  "server_info",
  "describe_scene",
  "describe_selection",
  "get_image",
  "get_node",
  "list_pages",
  "set_node_props",
  "undo_agent_action",
  "batch_update",
  "create_node",
  "delete_node",
  "render_design",
  "run_core_tool",
  "render",
  "set_fill",
  "set_stroke",
  "set_text",
  "set_text_properties",
  "set_font",
  "set_text_resize",
  "set_blend",
  "set_effects",
  "set_image_fill",
  "generate_vector_artwork",
  "import_svg_from_asset",
  "import_svg",
  "insert_icon",
  "fetch_icons",
  "search_icons",
  "list_fonts",
  "list_available_fonts",
  "export_image",
  "analyze_colors",
  "analyze_typography",
  "analyze_spacing",
] as const

describe("Designer tool activity presentation", () => {
  it("defines a presentation for every current Designer MCP tool", () => {
    expect([...DESIGNER_TOOL_NAMES].sort()).toEqual(
      [...EXPECTED_DESIGNER_TOOLS].sort()
    )
  })

  it("uses semantic categories instead of unique arbitrary colors", () => {
    expect(
      getToolActivityPresentation("designer__describe_scene").category
    ).toBe("inspect")
    expect(getToolActivityPresentation("designer__search_icons").category).toBe(
      "search"
    )
    expect(
      getToolActivityPresentation("designer__render_design").category
    ).toBe("create")
    expect(getToolActivityPresentation("designer__batch_update").category).toBe(
      "edit"
    )
    expect(
      getToolActivityPresentation("designer__analyze_spacing").category
    ).toBe("review")
    expect(getToolActivityPresentation("designer__export_image").category).toBe(
      "export"
    )
    expect(getToolActivityPresentation("designer__delete_node").category).toBe(
      "destructive"
    )
  })

  it("recognizes Eve session continuation prompts as runtime activity", () => {
    expect(
      getToolActivityPresentation("Session limit continuation")
    ).toMatchObject({
      category: "system",
      runningLabel: "Continuing the AI session",
    })
  })

  it("presents Eve skill loading as stable runtime activity", () => {
    expect(getToolActivityPresentation("load_skill")).toMatchObject({
      category: "system",
      completeLabel: "Applied the design playbook",
    })
  })

  it("resolves the nested operation for run_core_tool", () => {
    expect(
      getEffectiveToolName("designer__run_core_tool", {
        toolName: "set_fill",
      })
    ).toBe("set_fill")
    expect(
      getToolActivityPresentation("designer__run_core_tool", {
        toolName: "set_fill",
      }).runningLabel
    ).toBe("Adjusting the colors")
  })

  it("provides a readable neutral fallback for future tools", () => {
    expect(
      getToolActivityPresentation("designer__future_canvas_tool")
    ).toMatchObject({
      category: "system",
      completeLabel: "Finished Future canvas tool",
      runningLabel: "Running Future canvas tool",
    })
  })
})
