import { describe, expect, it } from "vitest"

import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
  DEFAULT_BRIDGE_HOST,
  DEFAULT_BRIDGE_PORT,
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_REQUEST_TIMEOUT_MS,
} from "../src/config/constants"
import { readAgentMcpConfig } from "../src/config/env"

describe("agent MCP config", () => {
  it("exports stable defaults", () => {
    expect(AGENT_MCP_SERVER_NAME).toBe("designer-agent-mcp")
    expect(AGENT_MCP_PROTOCOL_VERSION).toBe("0.1.0")
    expect(DEFAULT_BRIDGE_HOST).toBe("127.0.0.1")
    expect(DEFAULT_BRIDGE_PORT).toBe(7631)
    expect(DEFAULT_HEARTBEAT_INTERVAL_MS).toBe(5_000)
    expect(DEFAULT_REQUEST_TIMEOUT_MS).toBe(15_000)
  })

  it("reads environment overrides", () => {
    expect(
      readAgentMcpConfig({
        AGENT_MCP_BRIDGE_HOST: "localhost",
        AGENT_MCP_BRIDGE_PORT: "9999",
        AGENT_MCP_HEARTBEAT_INTERVAL_MS: "250",
        AGENT_MCP_REQUEST_TIMEOUT_MS: "1000",
      })
    ).toEqual({
      bridgeHost: "localhost",
      bridgePort: 9999,
      heartbeatIntervalMs: 250,
      requestTimeoutMs: 1000,
    })
  })
})
