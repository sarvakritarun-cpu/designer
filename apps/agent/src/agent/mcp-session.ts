const LOCAL_AGENT_MCP_BRIDGE_URL = "http://127.0.0.1:7631"
const PRODUCTION_AGENT_MCP_BRIDGE_URL = ""
const LOCAL_PARTYKIT_HOST = "127.0.0.1:1999"
const PRODUCTION_PARTYKIT_HOST = "realtime.designer.sarvakrit.com"

export type AgentBridgeTransport = "partykit" | "postgres"
export type AgentBridgeRoutingMode = "document" | "user"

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

export function getAgentBridgeTransport(
  value: string | undefined
): AgentBridgeTransport {
  return value?.trim().toLowerCase() === "partykit" ? "partykit" : "postgres"
}

export function getPartyKitHost(
  value: string | undefined,
  env: Record<string, string | undefined> = process.env,
  browserHostname?: string
) {
  const configured = value?.trim()
  if (configured)
    return configured.replace(/^https?:\/\//, "").replace(/\/$/, "")

  if (browserHostname) {
    return browserHostname === "localhost" || browserHostname === "127.0.0.1"
      ? LOCAL_PARTYKIT_HOST
      : PRODUCTION_PARTYKIT_HOST
  }
  return env.VERCEL || env.NODE_ENV === "production"
    ? PRODUCTION_PARTYKIT_HOST
    : LOCAL_PARTYKIT_HOST
}

export function createRoomMcpUrl(origin: string, roomId: string) {
  const url = new URL("/mcp", origin)
  url.searchParams.set("room", roomId)
  return url.toString()
}

export function createMcpUrl(origin: string) {
  return new URL("/mcp", origin).toString()
}

export function getAgentBridgeRoutingMode(
  value: string | undefined
): AgentBridgeRoutingMode {
  return value?.trim().toLowerCase() === "user" ? "user" : "document"
}

export const AGENT_BRIDGE_TRANSPORT = getAgentBridgeTransport(
  process.env.NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT
)

export const AGENT_BRIDGE_ROUTING_MODE = getAgentBridgeRoutingMode(
  process.env.NEXT_PUBLIC_AGENT_BRIDGE_ROUTING_MODE
)

export const PARTYKIT_HOST = getPartyKitHost(
  process.env.NEXT_PUBLIC_PARTYKIT_HOST,
  process.env,
  typeof window === "undefined" ? undefined : window.location.hostname
)
