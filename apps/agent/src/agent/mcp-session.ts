const DEFAULT_AGENT_MCP_BRIDGE_URL = "http://127.0.0.1:7631"

export function getAgentMcpBridgeUrl(value: string | undefined) {
  return value?.trim() || DEFAULT_AGENT_MCP_BRIDGE_URL
}

export const AGENT_MCP_BRIDGE_URL = getAgentMcpBridgeUrl(
  process.env.NEXT_PUBLIC_AGENT_MCP_BRIDGE_URL
)

export const AGENT_MCP_BRIDGE_ENABLED =
  process.env.NEXT_PUBLIC_AGENT_MCP_BRIDGE_ENABLED !== "false"
