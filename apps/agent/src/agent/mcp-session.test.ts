import { describe, expect, it } from "vitest"

import { getAgentMcpBridgeUrl } from "./mcp-session"

describe("getAgentMcpBridgeUrl", () => {
  it("uses the local bridge by default", () => {
    expect(getAgentMcpBridgeUrl(undefined, {})).toBe("http://127.0.0.1:7631")
    expect(getAgentMcpBridgeUrl("", {})).toBe("http://127.0.0.1:7631")
  })

  it("uses the production bridge on Vercel", () => {
    expect(getAgentMcpBridgeUrl(undefined, { VERCEL: "1" })).toBe(
      "https://designer-agent-mcp.sarvakrit-arun.workers.dev"
    )
  })

  it("normalizes the configured bridge origin", () => {
    expect(
      getAgentMcpBridgeUrl(" https://mcp.designer.sarvakrit.com ", {})
    ).toBe("https://mcp.designer.sarvakrit.com")
  })
})
