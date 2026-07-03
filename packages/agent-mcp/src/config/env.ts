import {
  DEFAULT_BRIDGE_HOST,
  DEFAULT_BRIDGE_PORT,
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_REQUEST_TIMEOUT_MS,
} from "./constants"

export type AgentMcpConfig = {
  bridgeHost: string
  bridgePort: number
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

export function readAgentMcpConfig(
  env: Record<string, string | undefined> = process.env
) {
  return {
    bridgeHost: env.AGENT_MCP_BRIDGE_HOST ?? DEFAULT_BRIDGE_HOST,
    bridgePort: readNumber(env.AGENT_MCP_BRIDGE_PORT, DEFAULT_BRIDGE_PORT),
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
