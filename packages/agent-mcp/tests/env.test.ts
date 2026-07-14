import { describe, expect, it } from "vitest"

import { readAgentMcpConfig } from "../src/config/env"

describe("agent MCP env config", () => {
  it("uses default host and port when no bridge URL is provided", () => {
    const config = readAgentMcpConfig({})
    expect(config.bridgeHost).toBe("127.0.0.1")
    expect(config.bridgePort).toBe(7631)
    expect(config.bridgeUrl).toBeUndefined()
  })

  it("parses AGENT_MCP_BRIDGE_URL with explicit scheme and port", () => {
    const config = readAgentMcpConfig({
      AGENT_MCP_BRIDGE_URL: "https://partykit.dev:8443",
      AGENT_MCP_HEARTBEAT_INTERVAL_MS: "3500",
      AGENT_MCP_REQUEST_TIMEOUT_MS: "12000",
    })

    expect(config.bridgeUrl).toBe("https://partykit.dev:8443")
    expect(config.bridgeHost).toBe("partykit.dev")
    expect(config.bridgePort).toBe(8443)
    expect(config.heartbeatIntervalMs).toBe(3500)
    expect(config.requestTimeoutMs).toBe(12000)
  })

  it("parses AGENT_MCP_BRIDGE_URL without explicit scheme as HTTPS", () => {
    const config = readAgentMcpConfig({
      AGENT_MCP_BRIDGE_URL: "partykit.dev",
    })

    expect(config.bridgeUrl).toBe("https://partykit.dev")
    expect(config.bridgeHost).toBe("partykit.dev")
    expect(config.bridgePort).toBe(443)
  })

  it("uses the platform PORT for hosted HTTP deployments", () => {
    const config = readAgentMcpConfig({ PORT: "3000" })

    expect(config.bridgeHost).toBe("127.0.0.1")
    expect(config.bridgePort).toBe(3000)
  })
})
