import {
  createAgentMcpToolCatalog,
  getAgentMcpToolDefinition,
  readAgentMcpConfig,
  type AgentMcpToolName,
} from "@workspace/agent-mcp"

import { PostgresBridgeCoordinator } from "./postgres-bridge"

export function createXmcpToolModule(name: AgentMcpToolName) {
  const definition = getAgentMcpToolDefinition(name)
  return {
    handler: async (args: Record<string, unknown> = {}) => {
      const startedAt = Date.now()
      const coordinator = new PostgresBridgeCoordinator()
      if (name === "server_info") await coordinator.refresh()
      const config = readAgentMcpConfig({
        ...process.env,
        AGENT_MCP_BRIDGE_URL:
          process.env.AGENT_MCP_BRIDGE_URL ??
          (process.env.VERCEL
            ? "https://mcp.designer.sarvakrit.com"
            : undefined),
      })
      const runtimeDefinition = createAgentMcpToolCatalog({
        bridgeAuthConfigured: true,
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
