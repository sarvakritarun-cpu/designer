import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"

import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
} from "./config/constants"
import { readAgentMcpConfig, type AgentMcpConfig } from "./config/env"
import { ServerInfoSchema, type ServerInfo } from "./bridge/protocol"
import {
  BridgeSessionManager,
  EmptyBridgeSessionSummary,
} from "./bridge/sessions"

export const PHASE_1_TOOL_NAMES = ["ping", "server_info"] as const

export type Phase1ToolName = (typeof PHASE_1_TOOL_NAMES)[number]

export type AgentMcpServerOptions = {
  config?: AgentMcpConfig
  sessions?: BridgeSessionManager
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

export function getServerInfo(
  config = readAgentMcpConfig(),
  sessions?: BridgeSessionManager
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

  return server
}
