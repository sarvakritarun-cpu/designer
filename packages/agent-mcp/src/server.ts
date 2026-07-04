import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"

import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
} from "./config/constants"
import { readAgentMcpConfig, type AgentMcpConfig } from "./config/env"
import { BridgeErrorCode } from "./bridge/errors"
import { ServerInfoSchema, type ServerInfo } from "./bridge/protocol"
import {
  EmptyBridgeSessionSummary,
  type BridgeSessionCoordinator,
} from "./bridge/sessions"

export const PHASE_1_TOOL_NAMES = ["ping", "server_info"] as const
export const PHASE_3_TOOL_NAMES = [
  "describe_scene",
  "describe_selection",
  "get_node",
  "list_pages",
] as const
export const PHASE_4_TOOL_NAMES = [
  "set_node_props",
  "undo_agent_action",
] as const
export const PHASE_5_TOOL_NAMES = ["batch_update"] as const
export const PHASE_6_TOOL_NAMES = ["create_node", "delete_node"] as const
export const AGENT_MCP_TOOL_NAMES = [
  ...PHASE_1_TOOL_NAMES,
  ...PHASE_3_TOOL_NAMES,
  ...PHASE_4_TOOL_NAMES,
  ...PHASE_5_TOOL_NAMES,
  ...PHASE_6_TOOL_NAMES,
] as const

export type Phase1ToolName = (typeof PHASE_1_TOOL_NAMES)[number]
export type Phase3ToolName = (typeof PHASE_3_TOOL_NAMES)[number]
export type Phase4ToolName = (typeof PHASE_4_TOOL_NAMES)[number]
export type Phase5ToolName = (typeof PHASE_5_TOOL_NAMES)[number]
export type Phase6ToolName = (typeof PHASE_6_TOOL_NAMES)[number]
export type AgentMcpToolName = (typeof AGENT_MCP_TOOL_NAMES)[number]

export type AgentMcpServerOptions = {
  config?: AgentMcpConfig
  sessions?: BridgeSessionCoordinator
}

export type PingResult = {
  ok: true
  protocolVersion: string
  serverName: string
}

function toToolResult(structuredContent: Record<string, unknown>) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(structuredContent, null, 2),
      },
    ],
    structuredContent,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function errorToolResult(code: string, message: string) {
  return toToolResult({
    error: { code, message },
    ok: false,
  })
}

function createBridgeRequest(method: string, params?: unknown) {
  return {
    id: `mcp_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    method,
    params,
  }
}

async function forwardReadTool(
  sessions: BridgeSessionCoordinator | undefined,
  method: string,
  params?: unknown
) {
  const responsePromise = sessions?.sendToActive(
    createBridgeRequest(method, params)
  )
  if (!responsePromise) {
    return errorToolResult(
      BridgeErrorCode.BridgeDisconnected,
      "No active editor bridge session is connected."
    )
  }

  try {
    const response = await responsePromise
    if (!response.ok) {
      return errorToolResult(response.error.code, response.error.message)
    }

    return toToolResult(
      isRecord(response.result) ? response.result : { result: response.result }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return errorToolResult(
      message.toLowerCase().includes("timed out")
        ? BridgeErrorCode.Timeout
        : BridgeErrorCode.BridgeDisconnected,
      message
    )
  }
}

export function getServerInfo(
  config = readAgentMcpConfig(),
  sessions?: BridgeSessionCoordinator
): ServerInfo {
  const sessionSummary = sessions?.getSummary() ?? EmptyBridgeSessionSummary

  return ServerInfoSchema.parse({
    activeSessionId: sessionSummary.sessionId,
    bridgeAuthConfigured: false,
    bridgeConnected: sessionSummary.state === "connected",
    bridgeConnectedAt: sessionSummary.connectedAt,
    bridgeHost: config.bridgeHost,
    bridgeLastSeenAt: sessionSummary.lastSeenAt,
    bridgePort: config.bridgePort,
    protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
    requestTimeoutMs: config.requestTimeoutMs,
    serverName: AGENT_MCP_SERVER_NAME,
  })
}

export function getPingResult(): PingResult {
  return {
    ok: true,
    protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
    serverName: AGENT_MCP_SERVER_NAME,
  }
}

export function createAgentMcpServer(options: AgentMcpServerOptions = {}) {
  const config = options.config ?? readAgentMcpConfig()
  const sessions = options.sessions
  const server = new McpServer({
    name: AGENT_MCP_SERVER_NAME,
    version: AGENT_MCP_PROTOCOL_VERSION,
  })

  server.registerTool(
    "ping",
    {
      description: "Check that the Designer Agent MCP server is running.",
      outputSchema: {
        ok: z.literal(true),
        protocolVersion: z.string(),
        serverName: z.string(),
      },
    },
    async () => toToolResult(getPingResult())
  )

  server.registerTool(
    "server_info",
    {
      description:
        "Return server metadata and current editor bridge connection status.",
      outputSchema: {
        activeSessionId: z.string().nullable(),
        bridgeAuthConfigured: z.boolean(),
        bridgeConnected: z.boolean(),
        bridgeConnectedAt: z.number().nullable(),
        bridgeHost: z.string(),
        bridgeLastSeenAt: z.number().nullable(),
        bridgePort: z.number(),
        protocolVersion: z.string(),
        requestTimeoutMs: z.number(),
        serverName: z.string(),
      },
    },
    async () => toToolResult(getServerInfo(config, sessions))
  )

  const readToolOutputSchema = {
    children: z.unknown().optional(),
    currentPage: z.unknown().optional(),
    currentPageId: z.string().optional(),
    documentName: z.string().optional(),
    error: z
      .object({
        code: z.string(),
        message: z.string(),
      })
      .optional(),
    node: z.unknown().optional(),
    nodeCountsByType: z.record(z.string(), z.number()).optional(),
    nodes: z.unknown().optional(),
    ok: z.boolean().optional(),
    pageCount: z.number().optional(),
    pages: z.unknown().optional(),
    parent: z.unknown().nullable().optional(),
    result: z.unknown().optional(),
    selectedCount: z.number().optional(),
    selectedIds: z.array(z.string()).optional(),
    selection: z.unknown().optional(),
    totalNodesOnPage: z.number().optional(),
    tree: z.unknown().optional(),
    truncated: z.boolean().optional(),
  }
  const setNodePropsOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean(),
    canUndoBefore: z.boolean(),
    changedNodeIds: z.array(z.string()),
    sceneVersionAfter: z.number(),
    sceneVersionBefore: z.number(),
    success: z.boolean(),
  }
  const batchUpdateOutputSchema = {
    ...setNodePropsOutputSchema,
    operationResults: z.array(
      z.object({
        changed: z.boolean(),
        changedKeys: z.array(z.string()),
        id: z.string(),
        index: z.number(),
      })
    ),
  }
  const createNodeOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean(),
    canUndoBefore: z.boolean(),
    createdNodeId: z.string(),
    node: z.unknown().nullable(),
    parentId: z.string(),
    sceneVersionAfter: z.number(),
    sceneVersionBefore: z.number(),
    selectedIds: z.array(z.string()),
    success: z.boolean(),
  }
  const deleteNodeOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean(),
    canUndoBefore: z.boolean(),
    deletedNodeIds: z.array(z.string()),
    sceneVersionAfter: z.number(),
    sceneVersionBefore: z.number(),
    skippedLockedNodeIds: z.array(z.string()),
    success: z.boolean(),
  }
  const undoOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean(),
    canUndoBefore: z.boolean(),
    undoPerformed: z.boolean(),
  }

  server.registerTool(
    "list_pages",
    {
      description:
        "List available editor pages and identify the active page without mutating editor state.",
      outputSchema: readToolOutputSchema,
    },
    async () => forwardReadTool(sessions, "agent.list_pages")
  )

  server.registerTool(
    "get_node",
    {
      description: "Return read-only details for one editor scene node by id.",
      inputSchema: {
        id: z.string().min(1),
      },
      outputSchema: readToolOutputSchema,
    },
    async ({ id }) => forwardReadTool(sessions, "agent.get_node", { id })
  )

  server.registerTool(
    "describe_selection",
    {
      description: "Return read-only details for the current editor selection.",
      outputSchema: readToolOutputSchema,
    },
    async () => forwardReadTool(sessions, "agent.describe_selection")
  )

  server.registerTool(
    "describe_scene",
    {
      description:
        "Summarize the current page scene tree, node counts, and selection without mutating editor state.",
      inputSchema: z
        .object({
          maxDepth: z.number().int().positive().max(20).optional(),
          maxNodes: z.number().int().positive().max(2_000).optional(),
        })
        .optional(),
      outputSchema: readToolOutputSchema,
    },
    async (params = {}) =>
      forwardReadTool(sessions, "agent.describe_scene", params)
  )

  server.registerTool(
    "set_node_props",
    {
      description:
        "Mutate one or more node properties in the connected editor.",
      inputSchema: {
        ids: z.array(z.string().min(1)).optional(),
        props: z.record(z.string(), z.unknown()),
      },
      outputSchema: setNodePropsOutputSchema,
    },
    async (args: { ids?: string[]; props: Record<string, unknown> }) =>
      forwardReadTool(sessions, "agent.set_node_props", args)
  )

  server.registerTool(
    "batch_update",
    {
      description:
        "Apply multiple validated node property updates in one undoable editor transaction.",
      inputSchema: {
        operations: z
          .array(
            z.object({
              id: z.string().min(1),
              props: z.record(z.string(), z.unknown()),
            })
          )
          .min(1),
      },
      outputSchema: batchUpdateOutputSchema,
    },
    async (args: {
      operations: Array<{ id: string; props: Record<string, unknown> }>
    }) => forwardReadTool(sessions, "agent.batch_update", args)
  )

  server.registerTool(
    "create_node",
    {
      description:
        "Create one basic design node in the connected editor and select it.",
      inputSchema: {
        height: z.number().optional(),
        parentId: z.string().min(1).optional(),
        props: z.record(z.string(), z.unknown()).optional(),
        type: z.enum([
          "FRAME",
          "RECTANGLE",
          "ELLIPSE",
          "LINE",
          "POLYGON",
          "STAR",
          "TEXT",
        ]),
        width: z.number().optional(),
        x: z.number().optional(),
        y: z.number().optional(),
      },
      outputSchema: createNodeOutputSchema,
    },
    async (args: {
      height?: number
      parentId?: string
      props?: Record<string, unknown>
      type:
        "FRAME" | "RECTANGLE" | "ELLIPSE" | "LINE" | "POLYGON" | "STAR" | "TEXT"
      width?: number
      x?: number
      y?: number
    }) => forwardReadTool(sessions, "agent.create_node", args)
  )

  server.registerTool(
    "delete_node",
    {
      description:
        "Delete one or more explicit node ids from the connected editor.",
      inputSchema: {
        ids: z.array(z.string().min(1)).min(1),
      },
      outputSchema: deleteNodeOutputSchema,
    },
    async (args: { ids: string[] }) =>
      forwardReadTool(sessions, "agent.delete_node", args)
  )

  server.registerTool(
    "undo_agent_action",
    {
      description: "Undo the last agent-initiated mutation if available.",
      outputSchema: undoOutputSchema,
    },
    async () => forwardReadTool(sessions, "agent.undo_agent_action")
  )

  return server
}
