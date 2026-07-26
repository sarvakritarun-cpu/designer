import { describe, expect, it } from "vitest"

import { getAgentMcpBridgeUrl } from "./mcp-session"
import {
  createMcpUrl,
  createRoomMcpUrl,
  getAgentBridgeRoutingMode,
  getAgentBridgeTransport,
  getPartyKitHost,
} from "./mcp-session"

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

describe("PartyKit bridge configuration", () => {
  it("defaults to the rollback-safe Postgres transport", () => {
    expect(getAgentBridgeTransport(undefined)).toBe("postgres")
    expect(getAgentBridgeTransport("partykit")).toBe("partykit")
  })

  it("selects local and production PartyKit hosts", () => {
    expect(getPartyKitHost(undefined, {}, "localhost")).toBe("127.0.0.1:1999")
    expect(getPartyKitHost(undefined, { VERCEL: "1" })).toBe(
      "realtime.designer.sarvakrit.com"
    )
  })

  it("creates a room-scoped MCP URL", () => {
    expect(
      createRoomMcpUrl(
        "https://designer.sarvakrit.com",
        "9dc029ce-d777-4cc4-ac72-e732fff3798a"
      )
    ).toBe(
      "https://designer.sarvakrit.com/mcp?room=9dc029ce-d777-4cc4-ac72-e732fff3798a"
    )
  })

  it("creates the permanent authenticated MCP URL", () => {
    expect(createMcpUrl("https://designer.sarvakrit.com")).toBe(
      "https://designer.sarvakrit.com/mcp"
    )
    expect(getAgentBridgeRoutingMode("user")).toBe("user")
    expect(getAgentBridgeRoutingMode(undefined)).toBe("document")
  })
})
