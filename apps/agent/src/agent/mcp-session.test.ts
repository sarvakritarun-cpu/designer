import { describe, expect, it } from "vitest"

import { getAgentMcpBridgeUrl } from "./mcp-session"

describe("getAgentMcpBridgeUrl", () => {
  it("uses the local bridge by default", () => {
    expect(getAgentMcpBridgeUrl(undefined, {})).toBe("http://127.0.0.1:7631")
    expect(getAgentMcpBridgeUrl("", {})).toBe("http://127.0.0.1:7631")
  })

  it("uses the production bridge on Vercel", () => {
    expect(getAgentMcpBridgeUrl(undefined, { VERCEL: "1" })).toBe("")
  })

  it("uses same-origin for deployed browser hosts", () => {
    expect(getAgentMcpBridgeUrl(undefined, {}, "designer.sarvakrit.com")).toBe(
      ""
    )
    expect(getAgentMcpBridgeUrl(undefined, {}, "preview.vercel.app")).toBe("")
  })

  it("uses the local bridge for local browser hosts", () => {
    expect(getAgentMcpBridgeUrl(undefined, {}, "localhost")).toBe(
      "http://127.0.0.1:7631"
    )
    expect(getAgentMcpBridgeUrl(undefined, {}, "127.0.0.1")).toBe(
      "http://127.0.0.1:7631"
    )
  })

  it("normalizes the configured bridge origin", () => {
    expect(getAgentMcpBridgeUrl(" https://designer.sarvakrit.com ", {})).toBe(
      "https://designer.sarvakrit.com"
    )
  })
})
