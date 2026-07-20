const LOCAL_AGENT_MCP_BRIDGE_URL = "http://127.0.0.1:7631"
const PRODUCTION_AGENT_MCP_BRIDGE_URL =
  "https://designer-agent-mcp.sarvakrit-arun.workers.dev"

export function getAgentMcpBridgeUrl(
  value: string | undefined,
  env: Record<string, string | undefined> = process.env
) {
  const configuredUrl = value?.trim()
  if (configuredUrl) return configuredUrl

  if (env.VERCEL || env.NODE_ENV === "production") {
    return PRODUCTION_AGENT_MCP_BRIDGE_URL
  }

  return LOCAL_AGENT_MCP_BRIDGE_URL
}

export const AGENT_MCP_BRIDGE_URL = getAgentMcpBridgeUrl(
  process.env.NEXT_PUBLIC_AGENT_MCP_BRIDGE_URL,
  process.env
)
