import { describe, expect, it } from "vitest"

import { getToolProgressLabel } from "./tool-status"

describe("getToolProgressLabel", () => {
  it("maps design mutations to user-facing progress", () => {
    expect(getToolProgressLabel("designer__render_design", false)).toBe(
      "Applying design changes"
    )
    expect(getToolProgressLabel("designer__render_design", true)).toBe(
      "Applied design changes"
    )
  })

  it("humanizes an unknown MCP tool", () => {
    expect(getToolProgressLabel("designer__custom_tool", false)).toBe(
      "Running Custom tool"
    )
  })
})
