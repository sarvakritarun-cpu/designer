import { createHash } from "node:crypto"

import {
  BridgeErrorCode,
  BridgeResponseSchema,
  BridgeSessionSummarySchema,
  createBridgeErrorResponse,
  type BridgeRequest,
  type BridgeResponse,
} from "@workspace/agent-contracts"
import {
  EmptyBridgeSessionSummary,
  type BridgeSessionCoordinator,
  type BridgeSessionSummary,
} from "@workspace/agent-mcp"

const DEFAULT_PARTYKIT_HOST = "127.0.0.1:1999"
const DEFAULT_REQUEST_TIMEOUT_MS = 15_000

export type PartyKitBridgeConfig = {
  host: string
  requestTimeoutMs: number
  serviceSecret: string
}

function normalizeHost(value: string) {
  return value.replace(/^https?:\/\//, "").replace(/\/$/, "")
}

function roomUrl(host: string, roomId: string) {
  const protocol =
    host.startsWith("127.0.0.1") || host.startsWith("localhost")
      ? "http"
      : "https"
  return `${protocol}://${host}/parties/main/${encodeURIComponent(roomId)}`
}

export function readPartyKitBridgeConfig(
  env: Record<string, string | undefined> = process.env
): PartyKitBridgeConfig {
  const rawTimeout = Number(env.AGENT_MCP_REQUEST_TIMEOUT_MS)
  return {
    host: normalizeHost(
      env.PARTYKIT_HOST?.trim() ||
        env.NEXT_PUBLIC_PARTYKIT_HOST?.trim() ||
        (env.VERCEL ? "realtime.designer.sarvakrit.com" : DEFAULT_PARTYKIT_HOST)
    ),
    requestTimeoutMs:
      Number.isFinite(rawTimeout) && rawTimeout > 0
        ? rawTimeout
        : DEFAULT_REQUEST_TIMEOUT_MS,
    serviceSecret: env.PARTYKIT_BRIDGE_SECRET?.trim() ?? "",
  }
}

export class MissingRoomBridgeCoordinator implements BridgeSessionCoordinator {
  getSummary() {
    return EmptyBridgeSessionSummary
  }

  sendToActive(request: BridgeRequest) {
    return Promise.resolve(
      createBridgeErrorResponse(
        request.id,
        BridgeErrorCode.RoomRequired,
        "Configure this MCP connection with /mcp?room=<room UUID>."
      )
    )
  }
}

export class PartyKitBridgeCoordinator implements BridgeSessionCoordinator {
  private summary: BridgeSessionSummary = EmptyBridgeSessionSummary

  constructor(
    private readonly roomId: string,
    private readonly config = readPartyKitBridgeConfig()
  ) {}

  getSummary() {
    return this.summary
  }

  async refresh() {
    if (this.config.serviceSecret.length < 32) {
      this.summary = EmptyBridgeSessionSummary
      return this.summary
    }

    try {
      const response = await this.fetchRoom({ method: "GET" })
      if (!response.ok) {
        this.summary = EmptyBridgeSessionSummary
        return this.summary
      }
      this.summary = BridgeSessionSummarySchema.parse(await response.json())
    } catch {
      this.summary = EmptyBridgeSessionSummary
    }
    return this.summary
  }

  sendToActive(request: BridgeRequest) {
    return this.dispatch(request)
  }

  private async dispatch(request: BridgeRequest): Promise<BridgeResponse> {
    if (this.config.serviceSecret.length < 32) {
      return createBridgeErrorResponse(
        request.id,
        BridgeErrorCode.BridgeDisconnected,
        "PartyKit bridge service secret is not configured."
      )
    }

    const startedAt = Date.now()
    try {
      const response = await this.fetchRoom({
        body: JSON.stringify(request),
        headers: { "content-type": "application/json" },
        method: "POST",
      })
      const payload: unknown = await response.json()
      const result = BridgeResponseSchema.parse(payload)
      console.info(
        JSON.stringify({
          durationMs: Date.now() - startedAt,
          event: "bridge.request.completed",
          resultClass: result.ok ? "success" : result.error.code,
          roomHash: createHash("sha256")
            .update(this.roomId)
            .digest("hex")
            .slice(0, 12),
        })
      )
      return result
    } catch (error) {
      const timedOut =
        error instanceof Error &&
        (error.name === "AbortError" ||
          error.message.toLowerCase().includes("timed out"))
      return createBridgeErrorResponse(
        request.id,
        timedOut ? BridgeErrorCode.Timeout : BridgeErrorCode.BridgeDisconnected,
        timedOut
          ? "Bridge request timed out."
          : "PartyKit bridge request failed."
      )
    }
  }

  private async fetchRoom(init: RequestInit) {
    const controller = new AbortController()
    const timer = setTimeout(
      () => controller.abort(),
      this.config.requestTimeoutMs + 1_000
    )
    try {
      return await fetch(roomUrl(this.config.host, this.roomId), {
        ...init,
        headers: {
          authorization: `Bearer ${this.config.serviceSecret}`,
          ...(init.headers ?? {}),
        },
        signal: controller.signal,
      })
    } finally {
      clearTimeout(timer)
    }
  }
}
