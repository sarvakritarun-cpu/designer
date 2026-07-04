import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js"
import { afterEach, describe, expect, it } from "vitest"

import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
} from "../src/config/constants"
import {
  AGENT_MCP_TOOL_NAMES,
  PHASE_1_TOOL_NAMES,
  PHASE_4_TOOL_NAMES,
  PHASE_5_TOOL_NAMES,
  PHASE_6_TOOL_NAMES,
  createAgentMcpServer,
  getPingResult,
  getServerInfo,
} from "../src/server"
import { BridgeSessionManager } from "../src/bridge/sessions"

const clients: Client[] = []
const servers: Awaited<ReturnType<typeof createConnectedServer>>[] = []

async function createConnectedServer(sessions?: BridgeSessionManager) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair()
  const server = createAgentMcpServer({
    config: {
      bridgeHost: "127.0.0.1",
      bridgePort: 7631,
      heartbeatIntervalMs: 5_000,
      requestTimeoutMs: 15_000,
    },
    sessions,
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
    sessions.activate("session_1", () => {}, undefined, 100)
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

  it("keeps Phase 1 tool names stable", () => {
    expect(PHASE_1_TOOL_NAMES).toEqual(["ping", "server_info"])
  })

  it("keeps Phase 4 tool names stable", () => {
    expect(PHASE_4_TOOL_NAMES).toEqual(["set_node_props", "undo_agent_action"])
  })

  it("keeps Phase 5 tool names stable", () => {
    expect(PHASE_5_TOOL_NAMES).toEqual(["batch_update"])
  })

  it("keeps Phase 6 tool names stable", () => {
    expect(PHASE_6_TOOL_NAMES).toEqual(["create_node", "delete_node"])
  })

  it("registers exactly the supported MCP tools", async () => {
    const server = await createConnectedServer()
    servers.push(server)
    const client = clients[0]
    const listed = await client.listTools()

    expect(listed.tools.map((tool) => tool.name).sort()).toEqual(
      [...AGENT_MCP_TOOL_NAMES].sort()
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

  it("returns bridge disconnected for read tools without an active editor", async () => {
    const server = await createConnectedServer(new BridgeSessionManager())
    servers.push(server)
    const client = clients[0]
    const result = await client.callTool({ name: "list_pages" })

    expect(result.structuredContent).toEqual({
      error: {
        code: "BRIDGE_DISCONNECTED",
        message: "No active editor bridge session is connected.",
      },
      ok: false,
    })
  })

  it("forwards read tools to the active editor bridge session", async () => {
    const sessions = new BridgeSessionManager()
    sessions.activate(
      "session_1",
      () => {},
      async (request) => {
        expect(request).toMatchObject({
          method: "agent.get_node",
          params: { id: "node_1" },
        })
        return {
          id: request.id,
          ok: true,
          result: {
            node: { id: "node_1", name: "Node 1", type: "RECTANGLE" },
          },
        }
      }
    )

    const server = await createConnectedServer(sessions)
    servers.push(server)
    const client = clients[0]
    const result = await client.callTool({
      arguments: { id: "node_1" },
      name: "get_node",
    })

    expect(result.structuredContent).toEqual({
      node: { id: "node_1", name: "Node 1", type: "RECTANGLE" },
    })
  })

  it("forwards set_node_props to the active editor bridge session", async () => {
    const sessions = new BridgeSessionManager()
    sessions.activate(
      "session_1",
      () => {},
      async (request) => {
        expect(request).toMatchObject({
          method: "agent.set_node_props",
          params: { ids: ["node_1"], props: { name: "Updated" } },
        })
        return {
          id: request.id,
          ok: true,
          result: {
            changedNodeIds: ["node_1"],
            canUndoAfter: true,
            canUndoBefore: false,
            sceneVersionAfter: 2,
            sceneVersionBefore: 1,
            success: true,
          },
        }
      }
    )

    const server = await createConnectedServer(sessions)
    servers.push(server)
    const client = clients[0]
    const result = await client.callTool({
      arguments: { ids: ["node_1"], props: { name: "Updated" } },
      name: "set_node_props",
    })

    expect(result.structuredContent).toEqual({
      changedNodeIds: ["node_1"],
      canUndoAfter: true,
      canUndoBefore: false,
      sceneVersionAfter: 2,
      sceneVersionBefore: 1,
      success: true,
    })
  })

  it("forwards batch_update to the active editor bridge session", async () => {
    const sessions = new BridgeSessionManager()
    sessions.activate(
      "session_1",
      () => {},
      async (request) => {
        expect(request).toMatchObject({
          method: "agent.batch_update",
          params: {
            operations: [
              { id: "node_1", props: { x: 10 } },
              { id: "node_2", props: { name: "Updated" } },
            ],
          },
        })
        return {
          id: request.id,
          ok: true,
          result: {
            changedNodeIds: ["node_1", "node_2"],
            canUndoAfter: true,
            canUndoBefore: false,
            operationResults: [
              {
                changed: true,
                changedKeys: ["x"],
                id: "node_1",
                index: 0,
              },
              {
                changed: true,
                changedKeys: ["name"],
                id: "node_2",
                index: 1,
              },
            ],
            sceneVersionAfter: 3,
            sceneVersionBefore: 1,
            success: true,
          },
        }
      }
    )

    const server = await createConnectedServer(sessions)
    servers.push(server)
    const client = clients[0]
    const result = await client.callTool({
      arguments: {
        operations: [
          { id: "node_1", props: { x: 10 } },
          { id: "node_2", props: { name: "Updated" } },
        ],
      },
      name: "batch_update",
    })

    expect(result.structuredContent).toEqual({
      changedNodeIds: ["node_1", "node_2"],
      canUndoAfter: true,
      canUndoBefore: false,
      operationResults: [
        {
          changed: true,
          changedKeys: ["x"],
          id: "node_1",
          index: 0,
        },
        {
          changed: true,
          changedKeys: ["name"],
          id: "node_2",
          index: 1,
        },
      ],
      sceneVersionAfter: 3,
      sceneVersionBefore: 1,
      success: true,
    })
  })

  it("forwards create_node to the active editor bridge session", async () => {
    const sessions = new BridgeSessionManager()
    sessions.activate(
      "session_1",
      () => {},
      async (request) => {
        expect(request).toMatchObject({
          method: "agent.create_node",
          params: {
            parentId: "page_1",
            props: { name: "Title", text: "Hello" },
            type: "TEXT",
            width: 200,
            x: 10,
            y: 20,
          },
        })
        return {
          id: request.id,
          ok: true,
          result: {
            canUndoAfter: true,
            canUndoBefore: false,
            createdNodeId: "node_1",
            node: { id: "node_1", type: "TEXT" },
            parentId: "page_1",
            sceneVersionAfter: 2,
            sceneVersionBefore: 1,
            selectedIds: ["node_1"],
            success: true,
          },
        }
      }
    )

    const server = await createConnectedServer(sessions)
    servers.push(server)
    const client = clients[0]
    const result = await client.callTool({
      arguments: {
        parentId: "page_1",
        props: { name: "Title", text: "Hello" },
        type: "TEXT",
        width: 200,
        x: 10,
        y: 20,
      },
      name: "create_node",
    })

    expect(result.structuredContent).toEqual({
      canUndoAfter: true,
      canUndoBefore: false,
      createdNodeId: "node_1",
      node: { id: "node_1", type: "TEXT" },
      parentId: "page_1",
      sceneVersionAfter: 2,
      sceneVersionBefore: 1,
      selectedIds: ["node_1"],
      success: true,
    })
  })

  it("forwards delete_node to the active editor bridge session", async () => {
    const sessions = new BridgeSessionManager()
    sessions.activate(
      "session_1",
      () => {},
      async (request) => {
        expect(request).toMatchObject({
          method: "agent.delete_node",
          params: { ids: ["node_1", "node_2"] },
        })
        return {
          id: request.id,
          ok: true,
          result: {
            canUndoAfter: true,
            canUndoBefore: false,
            deletedNodeIds: ["node_1"],
            sceneVersionAfter: 4,
            sceneVersionBefore: 3,
            skippedLockedNodeIds: ["node_2"],
            success: true,
          },
        }
      }
    )

    const server = await createConnectedServer(sessions)
    servers.push(server)
    const client = clients[0]
    const result = await client.callTool({
      arguments: { ids: ["node_1", "node_2"] },
      name: "delete_node",
    })

    expect(result.structuredContent).toEqual({
      canUndoAfter: true,
      canUndoBefore: false,
      deletedNodeIds: ["node_1"],
      sceneVersionAfter: 4,
      sceneVersionBefore: 3,
      skippedLockedNodeIds: ["node_2"],
      success: true,
    })
  })

  it("forwards undo_agent_action to the active editor bridge session", async () => {
    const sessions = new BridgeSessionManager()
    sessions.activate(
      "session_1",
      () => {},
      async (request) => {
        expect(request).toMatchObject({
          method: "agent.undo_agent_action",
        })
        return {
          id: request.id,
          ok: true,
          result: {
            canUndoAfter: false,
            canUndoBefore: true,
            undoPerformed: true,
          },
        }
      }
    )

    const server = await createConnectedServer(sessions)
    servers.push(server)
    const client = clients[0]
    const result = await client.callTool({ name: "undo_agent_action" })

    expect(result.structuredContent).toEqual({
      canUndoAfter: false,
      canUndoBefore: true,
      undoPerformed: true,
    })
  })
})
