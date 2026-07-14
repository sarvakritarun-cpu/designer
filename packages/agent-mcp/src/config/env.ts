import {
  DEFAULT_BRIDGE_HOST,
  DEFAULT_BRIDGE_PORT,
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_REQUEST_TIMEOUT_MS,
} from "./constants"

export type AgentMcpConfig = {
  bridgeHost: string
  bridgePort: number
  bridgeUrl?: string
  heartbeatIntervalMs: number
  requestTimeoutMs: number
}

function readNumber(value: string | undefined, fallback: number) {
  if (!value) {
    return fallback
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function parseBridgeUrl(value: string | undefined) {
  if (!value) {
    return undefined
  }

  const trimmed = value.trim()
  if (!trimmed) {
    return undefined
  }

  try {
    return new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`)
  } catch {
    return undefined
  }
}

export function readAgentMcpConfig(
  env: Record<string, string | undefined> = process.env
) {
  const bridgeUrl = parseBridgeUrl(env.AGENT_MCP_BRIDGE_URL)

  if (bridgeUrl) {
    return {
      bridgeHost: bridgeUrl.hostname || DEFAULT_BRIDGE_HOST,
      bridgePort:
        Number(bridgeUrl.port) || (bridgeUrl.protocol === "https:" ? 443 : 80),
      bridgeUrl: bridgeUrl.origin,
      heartbeatIntervalMs: readNumber(
        env.AGENT_MCP_HEARTBEAT_INTERVAL_MS,
        DEFAULT_HEARTBEAT_INTERVAL_MS
      ),
      requestTimeoutMs: readNumber(
        env.AGENT_MCP_REQUEST_TIMEOUT_MS,
        DEFAULT_REQUEST_TIMEOUT_MS
      ),
    } satisfies AgentMcpConfig
  }

  return {
    bridgeHost: env.AGENT_MCP_BRIDGE_HOST ?? DEFAULT_BRIDGE_HOST,
    bridgePort: readNumber(
      env.AGENT_MCP_BRIDGE_PORT ?? env.PORT,
      DEFAULT_BRIDGE_PORT
    ),
    heartbeatIntervalMs: readNumber(
      env.AGENT_MCP_HEARTBEAT_INTERVAL_MS,
      DEFAULT_HEARTBEAT_INTERVAL_MS
    ),
    requestTimeoutMs: readNumber(
      env.AGENT_MCP_REQUEST_TIMEOUT_MS,
      DEFAULT_REQUEST_TIMEOUT_MS
    ),
  } satisfies AgentMcpConfig
}
