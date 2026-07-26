import { createHash } from "node:crypto"

import {
  ActiveEditorResolutionSchema,
  BridgeRouterSummarySchema,
  BridgeErrorCode,
  BridgeResponseSchema,
  BridgeSessionSummarySchema,
  createBridgeErrorResponse,
  type BridgeRequest,
  type BridgeResponse,
  type ActiveEditorResolution,
  type BridgeRouterSummary,
} from "@workspace/agent-contracts"
import {
  type ActiveEditorRouter,
  EmptyBridgeSessionSummary,
  type BridgeSessionCoordinator,
  type BridgeSessionSummary,
} from "@workspace/agent-mcp"

import {
  findDesignerBridgeProfileRoom,
  validateBridgeTargetLease,
} from "./bridge-profile"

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

export class ActiveEditorRoutingError extends Error {
  constructor(
    readonly code: string,
    message: string
  ) {
    super(message)
  }
}

type ActiveEditorCoordinatorOptions = {
  legacyDocumentId?: string | null
  ownerId: string
  roomId: string
  routingKey: string
}

export class UserPartyKitBridgeCoordinator
  implements BridgeSessionCoordinator, ActiveEditorRouter
{
  private routerSummary: BridgeRouterSummary = {
    active: null,
    ambiguous: false,
    editors: [],
  }

  constructor(
    private readonly options: ActiveEditorCoordinatorOptions,
    private readonly config = readPartyKitBridgeConfig()
  ) {}

  getRouterSummary() {
    return this.routerSummary
  }

  getSummary(): BridgeSessionSummary {
    const active = this.routerSummary.active?.editor
    return active
      ? {
          connectedAt: active.connectedAt,
          lastSeenAt: active.lastInteractionAt || active.connectedAt,
          sessionId: active.browserSessionId,
          state: "connected",
        }
      : EmptyBridgeSessionSummary
  }

  async refresh() {
    return this.refreshRouter()
  }

  async refreshRouter() {
    const payload = await this.routerRequest({
      ...(this.options.legacyDocumentId
        ? { legacyDocumentId: this.options.legacyDocumentId }
        : {}),
      routingKey: this.options.routingKey,
      type: "router.summary",
    })
    this.routerSummary = BridgeRouterSummarySchema.parse(payload)
    return this.routerSummary
  }

  async resolveActive() {
    const payload = await this.routerRequest({
      ...(this.options.legacyDocumentId
        ? { legacyDocumentId: this.options.legacyDocumentId }
        : {}),
      routingKey: this.options.routingKey,
      type: "router.resolve",
    })
    return this.parseResolution(payload)
  }

  async select(documentId: string) {
    const payload = await this.routerRequest({
      documentId,
      ...(this.options.legacyDocumentId
        ? { legacyDocumentId: this.options.legacyDocumentId }
        : {}),
      routingKey: this.options.routingKey,
      type: "router.select",
    })
    const resolved = this.parseResolution(payload)
    await this.refreshRouter()
    return resolved
  }

  async clearSelection() {
    const payload = await this.routerRequest({
      ...(this.options.legacyDocumentId
        ? { legacyDocumentId: this.options.legacyDocumentId }
        : {}),
      routingKey: this.options.routingKey,
      type: "router.clear-selection",
    })
    const resolved = this.parseResolution(payload)
    await this.refreshRouter()
    return resolved
  }

  async sendToActive(request: BridgeRequest): Promise<BridgeResponse> {
    try {
      const resolved = await this.resolveActive()
      const leaseValid = await validateBridgeTargetLease(
        this.options.ownerId,
        resolved.target
      )
      if (!leaseValid) {
        return createBridgeErrorResponse(
          request.id,
          BridgeErrorCode.LeaseLost,
          "The selected editor no longer holds the active writer lease."
        )
      }
      const payload = await this.routerRequest(
        {
          request,
          target: resolved.target,
          type: "router.dispatch",
        },
        this.config.requestTimeoutMs + 1_000
      )
      return BridgeResponseSchema.parse(payload)
    } catch (error) {
      if (error instanceof ActiveEditorRoutingError) {
        return createBridgeErrorResponse(request.id, error.code, error.message)
      }
      const timedOut =
        error instanceof Error &&
        (error.name === "AbortError" ||
          error.message.toLowerCase().includes("timed out"))
      return createBridgeErrorResponse(
        request.id,
        timedOut ? BridgeErrorCode.Timeout : BridgeErrorCode.BridgeDisconnected,
        timedOut ? "Bridge request timed out." : "Active editor routing failed."
      )
    }
  }

  private parseResolution(payload: unknown): ActiveEditorResolution {
    const envelope = payload as {
      error?: { code?: unknown; message?: unknown }
      ok?: unknown
      resolution?: unknown
    }
    if (envelope?.ok === false) {
      throw new ActiveEditorRoutingError(
        typeof envelope.error?.code === "string"
          ? envelope.error.code
          : BridgeErrorCode.BridgeDisconnected,
        typeof envelope.error?.message === "string"
          ? envelope.error.message
          : "Active editor routing failed."
      )
    }
    return ActiveEditorResolutionSchema.parse(envelope?.resolution)
  }

  private async routerRequest(body: unknown, timeoutMs = 5_000) {
    if (this.config.serviceSecret.length < 32) {
      throw new ActiveEditorRoutingError(
        BridgeErrorCode.BridgeDisconnected,
        "PartyKit bridge service secret is not configured."
      )
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(
        roomUrl(this.config.host, this.options.roomId),
        {
          body: JSON.stringify(body),
          headers: {
            authorization: `Bearer ${this.config.serviceSecret}`,
            "content-type": "application/json",
          },
          method: "POST",
          signal: controller.signal,
        }
      )
      const payload = (await response.json()) as unknown
      if (!response.ok) {
        const error = payload as {
          error?: { code?: unknown; message?: unknown } | string
        }
        throw new ActiveEditorRoutingError(
          typeof error.error === "object" &&
            typeof error.error?.code === "string"
            ? error.error.code
            : BridgeErrorCode.BridgeDisconnected,
          typeof error.error === "object" &&
            typeof error.error?.message === "string"
            ? error.error.message
            : `PartyKit routing failed with status ${response.status}.`
        )
      }
      return payload
    } finally {
      clearTimeout(timer)
    }
  }
}

export async function revokeUserEditorConnection(input: {
  clientId?: string
  documentId: string
  ownerId: string
}) {
  const roomId = await findDesignerBridgeProfileRoom(input.ownerId)
  if (!roomId) return false
  const config = readPartyKitBridgeConfig()
  if (config.serviceSecret.length < 32) return false
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5_000)
  try {
    const response = await fetch(roomUrl(config.host, roomId), {
      body: JSON.stringify({
        ...(input.clientId ? { clientId: input.clientId } : {}),
        documentId: input.documentId,
        type: "router.revoke",
      }),
      headers: {
        authorization: `Bearer ${config.serviceSecret}`,
        "content-type": "application/json",
      },
      method: "POST",
      signal: controller.signal,
    })
    return response.ok
  } finally {
    clearTimeout(timer)
  }
}
