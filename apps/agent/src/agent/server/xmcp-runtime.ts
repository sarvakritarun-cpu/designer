import {
  createAgentMcpToolCatalog,
  getAgentMcpToolDefinition,
  readAgentMcpConfig,
  type AgentMcpToolName,
} from "@workspace/agent-mcp"

import { PostgresBridgeCoordinator } from "./postgres-bridge"
import { ensureDesignerBridgeProfile } from "./bridge-profile"
import { getMcpRequestContext } from "./mcp-request-context"
import {
  MissingRoomBridgeCoordinator,
  PartyKitBridgeCoordinator,
  UserPartyKitBridgeCoordinator,
  readPartyKitBridgeConfig,
} from "./partykit-bridge"

function bridgeTransport() {
  return process.env.NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT === "partykit"
    ? "partykit"
    : "postgres"
}

function bridgeRouting() {
  return process.env.AGENT_BRIDGE_ROUTING_MODE === "user" ? "user" : "document"
}

function toolError(code: string, message: string) {
  const structuredContent = { error: { code, message }, ok: false }
  return {
    content: [
      {
        text: JSON.stringify(structuredContent, null, 2),
        type: "text" as const,
      },
    ],
    isError: true,
    structuredContent,
  }
}

export function createXmcpToolModule(name: AgentMcpToolName) {
  const definition = getAgentMcpToolDefinition(name)
  return {
    handler: async (args: Record<string, unknown> = {}) => {
      const startedAt = Date.now()
      const transport = bridgeTransport()
      const context = getMcpRequestContext()
      if (
        process.env.MCP_AUTH_MODE === "oauth" &&
        !context.scopes.includes(definition.requiredScope)
      ) {
        return toolError(
          "INSUFFICIENT_SCOPE",
          `This tool requires the ${definition.requiredScope} scope.`
        )
      }
      const userRouting =
        transport === "partykit" &&
        bridgeRouting() === "user" &&
        Boolean(context.userId && context.routingKey)
      const bridgeRoomId =
        userRouting && context.userId
          ? await ensureDesignerBridgeProfile(context.userId)
          : context.roomId
      const coordinator =
        transport === "partykit"
          ? userRouting && context.userId && context.routingKey && bridgeRoomId
            ? new UserPartyKitBridgeCoordinator({
                legacyDocumentId: context.legacyDocumentId,
                ownerId: context.userId,
                roomId: bridgeRoomId,
                routingKey: context.routingKey,
              })
            : bridgeRoomId
              ? new PartyKitBridgeCoordinator(bridgeRoomId)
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
        bridgeAuthConfigured: process.env.MCP_AUTH_MODE === "oauth",
        bridgeRoomId: userRouting ? null : bridgeRoomId,
        bridgeRouting: userRouting
          ? "authenticated-active-editor"
          : "document-room",
        bridgeTransport: transport,
        config,
        ...("refreshRouter" in coordinator ? { router: coordinator } : {}),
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
