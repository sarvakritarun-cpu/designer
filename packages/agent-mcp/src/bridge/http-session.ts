import type { BridgeRequest } from "./protocol"
import type { AgentMcpConfig } from "../config/env"
import {
  EmptyBridgeSessionSummary,
  type BridgeSessionSummary,
  type BridgeSessionCoordinator,
} from "./sessions"
import type { BridgeHttpClient } from "../http"

function toConnectedSummary(
  payload: {
    activeSessionId: string | null
    connectedAt: number | null
    lastSeenAt: number | null
    state: BridgeSessionSummary["state"]
  } | null
) {
  if (!payload?.activeSessionId || payload.state !== "connected") {
    return EmptyBridgeSessionSummary
  }

  return {
    connectedAt: payload.connectedAt,
    lastSeenAt: payload.lastSeenAt,
    sessionId: payload.activeSessionId,
    state: "connected",
  } satisfies BridgeSessionSummary
}

export type HttpBridgeSessionManagerOptions = {
  client: BridgeHttpClient
  config: AgentMcpConfig
}

export class HttpBridgeSessionManager implements BridgeSessionCoordinator {
  #client: BridgeHttpClient
  #config: AgentMcpConfig
  #summary: BridgeSessionSummary
  #pollTimer: ReturnType<typeof setInterval> | null = null

  constructor(options: HttpBridgeSessionManagerOptions) {
    this.#client = options.client
    this.#config = options.config
    this.#summary = EmptyBridgeSessionSummary
  }

  getSummary() {
    return this.#summary
  }

  async start() {
    try {
      await this.refresh()
    } catch {
      this.#summary = EmptyBridgeSessionSummary
    }

    if (this.#pollTimer) {
      return
    }

    this.#pollTimer = setInterval(
      () => {
        this.refresh().catch(() => {
          this.#summary = EmptyBridgeSessionSummary
        })
      },
      Math.max(this.#config.heartbeatIntervalMs * 2, 1_000)
    )
  }

  stop() {
    if (this.#pollTimer) {
      clearInterval(this.#pollTimer)
      this.#pollTimer = null
    }
  }

  async refresh() {
    const raw = await this.#client.getSessionSummary()
    const summary = toConnectedSummary(raw)
    this.#summary = summary
  }

  sendToActive(request: BridgeRequest) {
    if (this.#summary.state !== "connected") {
      return null
    }

    return this.#client.sendBridgeRequest(request)
  }
}
