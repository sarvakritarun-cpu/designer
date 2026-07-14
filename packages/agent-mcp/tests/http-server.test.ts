import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js"
import { afterEach, describe, expect, it } from "vitest"

import {
  createAgentMcpHttpServer,
  type AgentMcpHttpServer,
} from "../src/http-server"
import type { AgentMcpConfig } from "../src/config/env"

const clients: Client[] = []
const services: AgentMcpHttpServer[] = []

function config(): AgentMcpConfig {
  return {
    bridgeHost: "127.0.0.1",
    bridgePort: 0,
    heartbeatIntervalMs: 50,
    requestTimeoutMs: 500,
  }
}

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()))
  await Promise.all(services.splice(0).map((service) => service.stop()))
})

describe("agent MCP Streamable HTTP server", () => {
  it("serves health, bridge, and MCP tools from one listener", async () => {
    const service = createAgentMcpHttpServer({ config: config() })
    await service.start()
    services.push(service)

    const baseUrl = `http://127.0.0.1:${service.port}`
    const healthResponse = await fetch(`${baseUrl}/health`)
    expect(healthResponse.status).toBe(200)
    await expect(healthResponse.json()).resolves.toMatchObject({
      bridge: { state: "disconnected" },
      ok: true,
      serverName: "designer-agent-mcp",
    })

    const bridgeResponse = await fetch(`${baseUrl}/agent-bridge/session`)
    expect(bridgeResponse.status).toBe(200)
    await expect(bridgeResponse.json()).resolves.toMatchObject({
      activeSessionId: null,
      state: "disconnected",
    })

    const client = new Client({
      name: "agent-mcp-http-test-client",
      version: "0.0.0",
    })
    clients.push(client)
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`))
    )

    const result = await client.callTool({ name: "ping" })
    expect(result.structuredContent).toMatchObject({
      ok: true,
      serverName: "designer-agent-mcp",
    })
  })
})
