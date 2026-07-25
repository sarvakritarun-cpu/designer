import {
  createAgentMcpToolCatalog,
  getAgentMcpToolDefinition,
  readAgentMcpConfig,
  type AgentMcpToolName,
} from "@workspace/agent-mcp"

import { PostgresBridgeCoordinator } from "./postgres-bridge"
import { getMcpRequestContext } from "./mcp-request-context"
import {
  MissingRoomBridgeCoordinator,
  PartyKitBridgeCoordinator,
  readPartyKitBridgeConfig,
} from "./partykit-bridge"

function bridgeTransport() {
  return process.env.NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT === "partykit"
    ? "partykit"
    : "postgres"
}

export function createXmcpToolModule(name: AgentMcpToolName) {
  const definition = getAgentMcpToolDefinition(name)
  return {
    handler: async (args: Record<string, unknown> = {}) => {
      const startedAt = Date.now()
      const transport = bridgeTransport()
      const { roomId } = getMcpRequestContext()
      const coordinator =
        transport === "partykit"
          ? roomId
            ? new PartyKitBridgeCoordinator(roomId)
            : new MissingRoomBridgeCoordinator()
          : new PostgresBridgeCoordinator()
      if (name === "server_info" && "refresh" in coordinator) {
        await coordinator.refresh()
      }
      const partyKitConfig = readPartyKitBridgeConfig()
      const config = readAgentMcpConfig({
        ...process.env,
        AGENT_MCP_BRIDGE_URL:
          transport === "partykit"
            ? `${partyKitConfig.host.startsWith("127.0.0.1") || partyKitConfig.host.startsWith("localhost") ? "http" : "https"}://${partyKitConfig.host}`
            : (process.env.AGENT_MCP_BRIDGE_URL ??
              (process.env.VERCEL
                ? "https://designer.sarvakrit.com"
                : undefined)),
      })
      const runtimeDefinition = createAgentMcpToolCatalog({
        bridgeAuthConfigured: true,
        bridgeRoomId: roomId,
        bridgeTransport: transport,
        config,
        sessions: coordinator,
      }).find((candidate) => candidate.name === name)
      if (!runtimeDefinition) throw new Error(`Unknown Agent MCP tool: ${name}`)

      try {
        const result = await runtimeDefinition.handler(args)
        const structured = result.structuredContent as
          { ok?: boolean } | undefined
        console.info(
          JSON.stringify({
            deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? null,
            durationMs: Date.now() - startedAt,
            event: "mcp.tool.completed",
            resultClass:
              result.isError || structured?.ok === false ? "error" : "success",
            toolName: name,
          })
        )
        return result
      } catch (error) {
        console.error(
          JSON.stringify({
            deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? null,
            durationMs: Date.now() - startedAt,
            event: "mcp.tool.failed",
            resultClass: "exception",
            toolName: name,
          })
        )
        throw error
      }
    },
    metadata: {
      ...(definition.annotations
        ? { annotations: definition.annotations }
        : {}),
      description: definition.description,
      name: definition.name,
    },
    outputSchema: definition.outputSchema,
    schema: definition.inputSchema,
  }
}
