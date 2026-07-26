import { describe, expect, it } from "vitest"

import {
  AGENT_MCP_TOOL_NAMES,
  getAgentMcpToolDefinition,
} from "@workspace/agent-mcp"
import * as ping from "../../../mcp-tools/ping"
import * as server_info from "../../../mcp-tools/server_info"
import * as get_active_design from "../../../mcp-tools/get_active_design"
import * as list_open_designs from "../../../mcp-tools/list_open_designs"
import * as select_active_design from "../../../mcp-tools/select_active_design"
import * as clear_active_design_selection from "../../../mcp-tools/clear_active_design_selection"
import * as describe_scene from "../../../mcp-tools/describe_scene"
import * as describe_selection from "../../../mcp-tools/describe_selection"
import * as get_image from "../../../mcp-tools/get_image"
import * as get_node from "../../../mcp-tools/get_node"
import * as list_pages from "../../../mcp-tools/list_pages"
import * as set_node_props from "../../../mcp-tools/set_node_props"
import * as undo_agent_action from "../../../mcp-tools/undo_agent_action"
import * as batch_update from "../../../mcp-tools/batch_update"
import * as create_node from "../../../mcp-tools/create_node"
import * as delete_node from "../../../mcp-tools/delete_node"
import * as validate_design from "../../../mcp-tools/validate_design"
import * as render_design from "../../../mcp-tools/render_design"
import * as run_core_tool from "../../../mcp-tools/run_core_tool"
import * as render from "../../../mcp-tools/render"
import * as set_fill from "../../../mcp-tools/set_fill"
import * as set_stroke from "../../../mcp-tools/set_stroke"
import * as set_text from "../../../mcp-tools/set_text"
import * as set_text_properties from "../../../mcp-tools/set_text_properties"
import * as set_font from "../../../mcp-tools/set_font"
import * as set_text_resize from "../../../mcp-tools/set_text_resize"
import * as set_blend from "../../../mcp-tools/set_blend"
import * as set_effects from "../../../mcp-tools/set_effects"
import * as set_image_fill from "../../../mcp-tools/set_image_fill"
import * as set_image_fill_from_asset from "../../../mcp-tools/set_image_fill_from_asset"
import * as import_svg_from_asset from "../../../mcp-tools/import_svg_from_asset"
import * as import_svg from "../../../mcp-tools/import_svg"
import * as insert_icon from "../../../mcp-tools/insert_icon"
import * as fetch_icons from "../../../mcp-tools/fetch_icons"
import * as search_icons from "../../../mcp-tools/search_icons"
import * as list_fonts from "../../../mcp-tools/list_fonts"
import * as list_available_fonts from "../../../mcp-tools/list_available_fonts"
import * as export_image from "../../../mcp-tools/export_image"
import * as analyze_colors from "../../../mcp-tools/analyze_colors"
import * as analyze_typography from "../../../mcp-tools/analyze_typography"
import * as analyze_spacing from "../../../mcp-tools/analyze_spacing"

const modules = [
  ping,
  server_info,
  get_active_design,
  list_open_designs,
  select_active_design,
  clear_active_design_selection,
  describe_scene,
  describe_selection,
  get_image,
  get_node,
  list_pages,
  set_node_props,
  undo_agent_action,
  batch_update,
  create_node,
  delete_node,
  validate_design,
  render_design,
  run_core_tool,
  render,
  set_fill,
  set_stroke,
  set_text,
  set_text_properties,
  set_font,
  set_text_resize,
  set_blend,
  set_effects,
  set_image_fill,
  set_image_fill_from_asset,
  import_svg_from_asset,
  import_svg,
  insert_icon,
  fetch_icons,
  search_icons,
  list_fonts,
  list_available_fonts,
  export_image,
  analyze_colors,
  analyze_typography,
  analyze_spacing,
]

describe("xMCP tool modules", () => {
  it("exposes one module for every catalog tool with matching metadata", () => {
    expect(modules).toHaveLength(41)
    expect(modules.map((module) => module.metadata.name).sort()).toEqual(
      [...AGENT_MCP_TOOL_NAMES].sort()
    )

    for (const toolModule of modules) {
      const definition = getAgentMcpToolDefinition(toolModule.metadata.name)
      expect(toolModule.metadata.description).toBe(definition.description)
      expect(Object.keys(toolModule.schema ?? {}).sort()).toEqual(
        Object.keys(definition.inputSchema ?? {}).sort()
      )
      expect(Object.keys(toolModule.outputSchema ?? {}).sort()).toEqual(
        Object.keys(definition.outputSchema ?? {}).sort()
      )
    }
  })
})
