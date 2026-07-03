import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { afterEach, describe, expect, it } from "vitest"

import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
} from "../src/config/constants"
import {
  PHASE_1_TOOL_NAMES,
  createAgentMcpServer,
  getPingResult,
  getServerInfo,
} from "../src/server"
import { BridgeSessionManager } from "../src/bridge/sessions"

const clients: Client[] = []
const servers: Awaited<ReturnType<typeof createConnectedServer>>[] = []

async function createConnectedServer() {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair()
  const server = createAgentMcpServer({
    config: {
      bridgeHost: "127.0.0.1",
      bridgePort: 7631,
      heartbeatIntervalMs: 5_000,
      requestTimeoutMs: 15_000,
    },
  })
  const client = new Client({ name: "agent-mcp-test-client", version: "0.0.0" })
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ])
  clients.push(client)
  return server
}

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()))
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

describe("agent MCP Phase 1 server", () => {
  it("returns server info with disconnected bridge state", () => {
    expect(
      getServerInfo({
        bridgeHost: "localhost",
        bridgePort: 9999,
        heartbeatIntervalMs: 250,
        requestTimeoutMs: 1000,
      })
    ).toEqual({
      activeSessionId: null,
      bridgeAuthConfigured: false,
      bridgeConnected: false,
      bridgeConnectedAt: null,
      bridgeHost: "localhost",
      bridgeLastSeenAt: null,
      bridgePort: 9999,
      protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
      requestTimeoutMs: 1000,
      serverName: AGENT_MCP_SERVER_NAME,
    })
  })

  it("returns ping metadata", () => {
    expect(getPingResult()).toEqual({
      ok: true,
      protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
      serverName: AGENT_MCP_SERVER_NAME,
    })
  })

  it("returns connected bridge session metadata", () => {
    const sessions = new BridgeSessionManager()
    sessions.activate("session_1", () => {}, 100)
    sessions.touch("session_1", 150)

    expect(
      getServerInfo(
        {
          bridgeHost: "localhost",
          bridgePort: 9999,
          heartbeatIntervalMs: 250,
          requestTimeoutMs: 1000,
        },
        sessions
      )
    ).toEqual({
      activeSessionId: "session_1",
      bridgeAuthConfigured: false,
      bridgeConnected: true,
      bridgeConnectedAt: 100,
      bridgeHost: "localhost",
      bridgeLastSeenAt: 150,
      bridgePort: 9999,
      protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
      requestTimeoutMs: 1000,
      serverName: AGENT_MCP_SERVER_NAME,
    })
  })

  it("registers exactly the Phase 1 tools", async () => {
    const server = await createConnectedServer()
    servers.push(server)
    const client = clients[0]
    const listed = await client.listTools()

    expect(listed.tools.map((tool) => tool.name).sort()).toEqual(
      [...PHASE_1_TOOL_NAMES].sort()
    )
  })

  it("calls ping over MCP", async () => {
    const server = await createConnectedServer()
    servers.push(server)
    const client = clients[0]
    const result = await client.callTool({ name: "ping" })

    expect(result.structuredContent).toEqual(getPingResult())
    expect(result.content).toEqual([expect.objectContaining({ type: "text" })])
  })

  it("calls server_info over MCP", async () => {
    const server = await createConnectedServer()
    servers.push(server)
    const client = clients[0]
    const result = await client.callTool({ name: "server_info" })

    expect(result.structuredContent).toEqual(
      getServerInfo({
        bridgeHost: "127.0.0.1",
        bridgePort: 7631,
        heartbeatIntervalMs: 5_000,
        requestTimeoutMs: 15_000,
      })
    )
  })
})
