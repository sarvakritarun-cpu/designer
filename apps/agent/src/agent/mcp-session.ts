const LOCAL_AGENT_MCP_BRIDGE_URL = "http://127.0.0.1:7631"
const PRODUCTION_AGENT_MCP_BRIDGE_URL = ""

export function getAgentMcpBridgeUrl(
  value: string | undefined,
  env: Record<string, string | undefined> = process.env,
  browserHostname?: string
) {
  const configuredUrl = value?.trim()
  if (configuredUrl) return configuredUrl

  if (browserHostname) {
    return browserHostname === "localhost" || browserHostname === "127.0.0.1"
      ? LOCAL_AGENT_MCP_BRIDGE_URL
      : PRODUCTION_AGENT_MCP_BRIDGE_URL
  }

  if (env.VERCEL || env.NODE_ENV === "production") {
    return PRODUCTION_AGENT_MCP_BRIDGE_URL
  }

  return LOCAL_AGENT_MCP_BRIDGE_URL
}

export const AGENT_MCP_BRIDGE_URL = getAgentMcpBridgeUrl(
  process.env.NEXT_PUBLIC_AGENT_MCP_BRIDGE_URL,
  process.env,
  typeof window === "undefined" ? undefined : window.location.hostname
)
