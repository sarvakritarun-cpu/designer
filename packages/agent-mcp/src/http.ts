import type { AgentMcpConfig } from "./config/env"
import type { BridgeRequest, BridgeResponse } from "./bridge/protocol"

export type BridgeSessionStatePayload = {
  activeSessionId: string | null
  connectedAt: number | null
  lastSeenAt: number | null
  state: "connected" | "disconnected"
}

export type BridgeHttpClientOptions = {
  baseUrl: string
  requestTimeoutMs: number
}

function buildBaseUrl(config: AgentMcpConfig) {
  if (config.bridgeUrl) {
    return config.bridgeUrl
  }

  const host = config.bridgeHost
  const port = config.bridgePort
  return `http://${host}:${port}`
}

function endpoint(baseUrl: string, path: string) {
  return `${baseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`
}

function parseJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new Error(`Bridge request failed with status ${response.status}`)
  }

  return response.json() as Promise<T>
}

export interface BridgeHttpClient {
  getSessionSummary(): Promise<BridgeSessionStatePayload>
  sendBridgeRequest(request: BridgeRequest): Promise<BridgeResponse>
}

async function requestJson<T>(
  url: string,
  requestInit: RequestInit,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, {
      ...requestInit,
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        ...(requestInit.headers ?? {}),
      },
    })
    return parseJsonResponse<T>(response)
  } finally {
    clearTimeout(timer)
  }
}

export function createBridgeHttpClient(
  config: AgentMcpConfig,
  options: Partial<BridgeHttpClientOptions> = {}
): BridgeHttpClient {
  const baseUrl = options.baseUrl ?? buildBaseUrl(config)
  const requestTimeoutMs = options.requestTimeoutMs ?? config.requestTimeoutMs

  return {
    async getSessionSummary() {
      return requestJson<BridgeSessionStatePayload>(
        endpoint(baseUrl, "/agent-bridge/session"),
        {
          method: "GET",
        },
        requestTimeoutMs
      )
    },
    async sendBridgeRequest(request: BridgeRequest) {
      return requestJson<BridgeResponse>(
        endpoint(baseUrl, "/agent-bridge/request"),
        {
          body: JSON.stringify(request),
          method: "POST",
        },
        requestTimeoutMs
      )
    },
  }
}
