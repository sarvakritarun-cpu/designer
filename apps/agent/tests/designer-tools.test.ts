import { describe, expect, it } from "vitest"

import { DESIGNER_MCP_TOOLS } from "../agent/lib/designer-tools"

describe("Designer MCP tool policy", () => {
  it("allows the bounded design workflow", () => {
    expect(DESIGNER_MCP_TOOLS).toContain("render_design")
    expect(DESIGNER_MCP_TOOLS).toContain("batch_update")
    expect(DESIGNER_MCP_TOOLS).toContain("export_image")
  })

  it("does not expose destructive or arbitrary bridge tools", () => {
    expect(DESIGNER_MCP_TOOLS).not.toContain("delete_node")
    expect(DESIGNER_MCP_TOOLS).not.toContain("run_core_tool")
    expect(DESIGNER_MCP_TOOLS).not.toContain("set_image_fill")
  })
})
