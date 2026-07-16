import { describe, expect, it } from "vitest"

import { getDesignerMcpUrl } from "./config"

describe("getDesignerMcpUrl", () => {
  it("uses the local MCP endpoint by default", () => {
    expect(getDesignerMcpUrl({})).toBe("http://127.0.0.1:7631/mcp")
  })

  it("uses a configured MCP endpoint", () => {
    expect(
      getDesignerMcpUrl({ DESIGNER_MCP_URL: " http://mcp.test/mcp " })
    ).toBe("http://mcp.test/mcp")
  })
})
