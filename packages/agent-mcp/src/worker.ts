import { DurableObject } from "cloudflare:workers"

import { createMcpHandler } from "agents/mcp"
import { z } from "zod"

import { BridgeErrorCode } from "./bridge/errors"
import {
  BridgeAuthenticateParamsSchema,
  BridgeHeartbeatParamsSchema,
  BridgeRequestSchema,
  BridgeResponseSchema,
  createBridgeErrorResponse,
  createBridgeSuccessResponse,
  type BridgeRequest,
  type BridgeResponse,
} from "./bridge/protocol"
import {
  EmptyBridgeSessionSummary,
  type BridgeSessionCoordinator,
  type BridgeSessionSummary,
} from "./bridge/sessions"
import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_REQUEST_TIMEOUT_MS,
} from "./config/constants"
import type { AgentMcpConfig } from "./config/env"
import { createAgentMcpServer } from "./server"

const BRIDGE_OBJECT_NAME = "designer-editor-bridge"
const MAX_REQUEST_BODY_BYTES = 1_048_576
const MCP_PATH = "/mcp"
const HEALTH_PATH = "/health"
const BRIDGE_PATH_AUTH = "/agent-bridge/auth"
const BRIDGE_PATH_HEARTBEAT = "/agent-bridge/heartbeat"
const BRIDGE_PATH_REQUEST = "/agent-bridge/request"
const BRIDGE_PATH_RESPONSE = "/agent-bridge/response"
const BRIDGE_PATH_SESSION = "/agent-bridge/session"
const BRIDGE_PATH_STREAM = "/agent-bridge/stream"

const BridgeSessionPayloadSchema = z
  .object({
    activeSessionId: z.string().min(1).nullable(),
    connectedAt: z.number().int().positive().nullable(),
    lastSeenAt: z.number().int().positive().nullable(),
    state: z.enum(["connected", "disconnected"]),
  })
  .strict()

type PendingBridgeRequest = {
  reject: (error: Error) => void
  resolve: (response: BridgeResponse) => void
  timer: ReturnType<typeof setTimeout>
}

type ActiveBridgeSession = {
  connectedAt: number
  controller: ReadableStreamDefaultController<Uint8Array> | null
  lastSeenAt: number
  sessionId: string
  streamToken: string | null
}

class BridgeRequestError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message)
  }
}

function bridgeCorsHeaders() {
  return {
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-origin": "*",
  }
}

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, {
    headers: bridgeCorsHeaders(),
    status,
  })
}

function invalidBridgeRequest(id: string, reason: string) {
  return createBridgeErrorResponse(id, BridgeErrorCode.InvalidRequest, reason)
}

function bridgePermissionError(id: string) {
  return createBridgeErrorResponse(
    id,
    BridgeErrorCode.PermissionDenied,
    "Bridge session is not active"
  )
}

async function readJsonBody(request: Request): Promise<unknown> {
  if (!request.body) {
    return null
  }

  const declaredLength = Number(request.headers.get("content-length"))
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > MAX_REQUEST_BODY_BYTES
  ) {
    throw new BridgeRequestError("Request body exceeds 1 MiB.", 413)
  }

  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let body = ""
  let size = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    size += value.byteLength
    if (size > MAX_REQUEST_BODY_BYTES) {
      await reader.cancel()
      throw new BridgeRequestError("Request body exceeds 1 MiB.", 413)
    }
    body += decoder.decode(value, { stream: true })
  }
  body += decoder.decode()

  if (!body) {
    return null
  }

  try {
    return JSON.parse(body) as unknown
  } catch {
    throw new BridgeRequestError("Request body must be valid JSON.")
  }
}

function parseBridgeRequest(payload: unknown) {
  const parsed = BridgeRequestSchema.safeParse(payload)
  if (!parsed.success) {
    throw new BridgeRequestError(
      parsed.error.issues.map((issue) => issue.message).join(", ")
    )
  }
  return parsed.data
}

function encodeStreamEvent(event: string, payload: unknown) {
  return new TextEncoder().encode(
    `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`
  )
}

function toSessionPayload(summary: BridgeSessionSummary) {
  return {
    activeSessionId: summary.sessionId,
    connectedAt: summary.connectedAt,
    lastSeenAt: summary.lastSeenAt,
    state: summary.state,
  }
}

export class BrowserBridgeDurableObject extends DurableObject<Env> {
  readonly #pendingRequests = new Map<string, PendingBridgeRequest>()
  #active: ActiveBridgeSession | null = null
  #heartbeatTimer: ReturnType<typeof setTimeout> | null = null

  async fetch(request: Request): Promise<Response> {
    try {
      return await this.#routeRequest(request)
    } catch (error) {
      const status = error instanceof BridgeRequestError ? error.status : 500
      const message =
        error instanceof BridgeRequestError
          ? error.message
          : "Internal bridge server error."
      console.error(
        JSON.stringify({
          error: error instanceof Error ? error.message : String(error),
          message: "Browser bridge request failed",
          path: new URL(request.url).pathname,
        })
      )
      return jsonResponse(invalidBridgeRequest("unknown", message), status)
    }
  }

  async #routeRequest(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: bridgeCorsHeaders(), status: 204 })
    }

    const pathname = new URL(request.url).pathname
    if (pathname === BRIDGE_PATH_SESSION) {
      return request.method === "GET"
        ? jsonResponse(toSessionPayload(this.#getSummary()))
        : this.#methodNotAllowed("GET")
    }

    if (pathname === BRIDGE_PATH_STREAM) {
      return request.method === "GET"
        ? this.#handleStream(request)
        : this.#methodNotAllowed("GET")
    }

    if (request.method !== "POST") {
      return this.#methodNotAllowed("POST")
    }

    switch (pathname) {
      case BRIDGE_PATH_AUTH:
        return this.#handleAuth(request)
      case BRIDGE_PATH_HEARTBEAT:
        return this.#handleHeartbeat(request)
      case BRIDGE_PATH_REQUEST:
        return this.#handleBridgeRequest(request)
      case BRIDGE_PATH_RESPONSE:
        return this.#handleBridgeResponse(request)
      default:
        return jsonResponse({ error: "Not found" }, 404)
    }
  }

  #methodNotAllowed(allow: string) {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      headers: {
        ...bridgeCorsHeaders(),
        allow,
        "content-type": "application/json; charset=utf-8",
      },
      status: 405,
    })
  }

  async #handleAuth(request: Request) {
    const parsed = parseBridgeRequest(await readJsonBody(request))
    if (parsed.method !== "bridge.authenticate") {
      return jsonResponse(
        createBridgeErrorResponse(
          parsed.id,
          BridgeErrorCode.MethodNotFound,
          `Unsupported bridge method: ${parsed.method}`
        )
      )
    }

    const params = BridgeAuthenticateParamsSchema.parse(parsed.params)
    this.#activate(params.sessionId)
    return jsonResponse(
      createBridgeSuccessResponse(parsed.id, {
        heartbeatIntervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
        sessionId: params.sessionId,
      })
    )
  }

  async #handleHeartbeat(request: Request) {
    const parsed = parseBridgeRequest(await readJsonBody(request))
    if (parsed.method !== "bridge.heartbeat") {
      return jsonResponse(
        createBridgeErrorResponse(
          parsed.id,
          BridgeErrorCode.MethodNotFound,
          `Unsupported bridge method: ${parsed.method}`
        )
      )
    }

    const params = BridgeHeartbeatParamsSchema.parse(parsed.params)
    if (!this.#active || this.#active.sessionId !== params.sessionId) {
      return jsonResponse(bridgePermissionError(parsed.id))
    }

    this.#active.lastSeenAt = Date.now()
    this.#scheduleHeartbeatExpiry()
    return jsonResponse(createBridgeSuccessResponse(parsed.id, { ok: true }))
  }

  #handleStream(request: Request) {
    const sessionId = new URL(request.url).searchParams.get("sessionId")
    if (!sessionId) {
      return jsonResponse(
        invalidBridgeRequest("unknown", "Missing sessionId query parameter"),
        400
      )
    }
    if (!this.#active || this.#active.sessionId !== sessionId) {
      return jsonResponse(bridgePermissionError("unknown"), 403)
    }

    if (this.#active.controller) {
      this.#closeController(this.#active.controller)
      this.#clearPending(new Error("Bridge stream was replaced"))
    }

    const streamToken = crypto.randomUUID()
    const stream = new ReadableStream<Uint8Array>({
      cancel: () => {
        if (this.#active?.streamToken === streamToken) {
          this.#active = null
          this.#clearHeartbeatTimer()
          this.#clearPending(new Error("Bridge stream closed"))
        }
      },
      start: (controller) => {
        if (!this.#active || this.#active.sessionId !== sessionId) {
          controller.close()
          return
        }
        this.#active.controller = controller
        this.#active.streamToken = streamToken
        controller.enqueue(new TextEncoder().encode(": connected\n\n"))
      },
    })

    return new Response(stream, {
      headers: {
        ...bridgeCorsHeaders(),
        "cache-control": "no-cache, no-transform",
        "content-type": "text/event-stream",
        "x-accel-buffering": "no",
      },
    })
  }

  async #handleBridgeRequest(request: Request) {
    const parsed = parseBridgeRequest(await readJsonBody(request))
    const active = this.#active
    if (!active?.controller) {
      return jsonResponse(
        createBridgeErrorResponse(
          parsed.id,
          BridgeErrorCode.BridgeDisconnected,
          "No active editor bridge session is connected."
        ),
        503
      )
    }

    const response = await this.#sendToBrowser(active, parsed)
    return jsonResponse(response)
  }

  async #handleBridgeResponse(request: Request) {
    const parsed = BridgeResponseSchema.safeParse(await readJsonBody(request))
    if (!parsed.success) {
      return jsonResponse(
        invalidBridgeRequest(
          "unknown",
          parsed.error.issues.map((issue) => issue.message).join(", ")
        ),
        400
      )
    }

    const pending = this.#pendingRequests.get(parsed.data.id)
    if (pending) {
      this.#pendingRequests.delete(parsed.data.id)
      clearTimeout(pending.timer)
      pending.resolve(parsed.data)
    }

    return jsonResponse(
      createBridgeSuccessResponse("agent-bridge-response", { ok: true })
    )
  }

  #sendToBrowser(active: ActiveBridgeSession, request: BridgeRequest) {
    return new Promise<BridgeResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#pendingRequests.delete(request.id)
        reject(new Error("Bridge request timed out"))
      }, DEFAULT_REQUEST_TIMEOUT_MS)

      this.#pendingRequests.set(request.id, { reject, resolve, timer })
      try {
        active.controller?.enqueue(encodeStreamEvent("request", request))
      } catch (error) {
        clearTimeout(timer)
        this.#pendingRequests.delete(request.id)
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }

  #activate(sessionId: string) {
    const now = Date.now()
    const previous = this.#active
    if (previous && previous.sessionId !== sessionId) {
      this.#emit(previous, "session-replaced", {
        reason: "SESSION_REPLACED",
        sessionId: previous.sessionId,
      })
      this.#closeController(previous.controller)
      this.#clearPending(new Error("SESSION_REPLACED"))
    }

    this.#active = {
      connectedAt:
        previous?.sessionId === sessionId ? previous.connectedAt : now,
      controller:
        previous?.sessionId === sessionId ? previous.controller : null,
      lastSeenAt: now,
      sessionId,
      streamToken:
        previous?.sessionId === sessionId ? previous.streamToken : null,
    }
    this.#scheduleHeartbeatExpiry()
  }

  #scheduleHeartbeatExpiry() {
    this.#clearHeartbeatTimer()
    this.#heartbeatTimer = setTimeout(() => {
      const active = this.#active
      if (!active) {
        return
      }
      const maxAge = DEFAULT_HEARTBEAT_INTERVAL_MS * 2
      const remaining = maxAge - (Date.now() - active.lastSeenAt)
      if (remaining > 0) {
        this.#heartbeatTimer = setTimeout(
          () => this.#expireHeartbeat(),
          remaining
        )
        return
      }
      this.#expireHeartbeat()
    }, DEFAULT_HEARTBEAT_INTERVAL_MS * 2)
  }

  #expireHeartbeat() {
    const active = this.#active
    if (!active) {
      return
    }
    this.#emit(active, "session-replaced", {
      reason: "HEARTBEAT_TIMEOUT",
      sessionId: active.sessionId,
    })
    this.#closeController(active.controller)
    this.#active = null
    this.#clearHeartbeatTimer()
    this.#clearPending(new Error("HEARTBEAT_TIMEOUT"))
  }

  #getSummary(): BridgeSessionSummary {
    const active = this.#active
    if (!active?.controller) {
      return EmptyBridgeSessionSummary
    }
    return {
      connectedAt: active.connectedAt,
      lastSeenAt: active.lastSeenAt,
      sessionId: active.sessionId,
      state: "connected",
    }
  }

  #emit(active: ActiveBridgeSession, event: string, payload: unknown) {
    try {
      active.controller?.enqueue(encodeStreamEvent(event, payload))
    } catch {
      // A disconnected stream is cleaned up by the stream cancel callback.
    }
  }

  #closeController(
    controller: ReadableStreamDefaultController<Uint8Array> | null
  ) {
    try {
      controller?.close()
    } catch {
      // The stream may already be closed by the client.
    }
  }

  #clearPending(error: Error) {
    for (const pending of this.#pendingRequests.values()) {
      clearTimeout(pending.timer)
      pending.reject(error)
    }
    this.#pendingRequests.clear()
  }

  #clearHeartbeatTimer() {
    if (this.#heartbeatTimer) {
      clearTimeout(this.#heartbeatTimer)
      this.#heartbeatTimer = null
    }
  }
}

class DurableObjectBridgeCoordinator implements BridgeSessionCoordinator {
  readonly #stub: DurableObjectStub
  readonly #summary: BridgeSessionSummary

  constructor(stub: DurableObjectStub, summary: BridgeSessionSummary) {
    this.#stub = stub
    this.#summary = summary
  }

  getSummary() {
    return this.#summary
  }

  sendToActive(request: BridgeRequest) {
    if (this.#summary.state !== "connected") {
      return null
    }

    return this.#stub
      .fetch("https://browser-bridge.internal/agent-bridge/request", {
        body: JSON.stringify(request),
        headers: { "content-type": "application/json" },
        method: "POST",
      })
      .then(async (response) => {
        const payload: unknown = await response.json()
        return BridgeResponseSchema.parse(payload)
      })
  }
}

async function fetchBridgeSummary(
  stub: DurableObjectStub
): Promise<BridgeSessionSummary> {
  try {
    const response = await stub.fetch(
      "https://browser-bridge.internal/agent-bridge/session"
    )
    const payload: unknown = await response.json()
    const parsed = BridgeSessionPayloadSchema.parse(payload)
    if (!parsed.activeSessionId || parsed.state !== "connected") {
      return EmptyBridgeSessionSummary
    }
    return {
      connectedAt: parsed.connectedAt,
      lastSeenAt: parsed.lastSeenAt,
      sessionId: parsed.activeSessionId,
      state: parsed.state,
    }
  } catch (error) {
    console.error(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
        message: "Failed to read browser bridge state",
      })
    )
    return EmptyBridgeSessionSummary
  }
}

function workerConfig(url: URL): AgentMcpConfig {
  return {
    bridgeHost: url.hostname,
    bridgePort: Number(url.port) || (url.protocol === "https:" ? 443 : 80),
    bridgeUrl: url.origin,
    heartbeatIntervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
    requestTimeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
  }
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url)
    const bridge = env.BROWSER_BRIDGE.getByName(BRIDGE_OBJECT_NAME)

    if (url.pathname.startsWith("/agent-bridge/")) {
      return bridge.fetch(request)
    }

    if (url.pathname === HEALTH_PATH) {
      if (request.method !== "GET") {
        return Response.json(
          { error: "Method not allowed" },
          { headers: { allow: "GET" }, status: 405 }
        )
      }
      const summary = await fetchBridgeSummary(bridge)
      return Response.json({
        bridge: summary,
        ok: true,
        protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
        serverName: AGENT_MCP_SERVER_NAME,
      })
    }

    if (url.pathname === MCP_PATH) {
      const summary = await fetchBridgeSummary(bridge)
      const sessions = new DurableObjectBridgeCoordinator(bridge, summary)
      const server = createAgentMcpServer({
        config: workerConfig(url),
        sessions,
      })
      return createMcpHandler(server, {
        corsOptions: {
          exposeHeaders: "Mcp-Session-Id",
          headers:
            "content-type, mcp-protocol-version, mcp-session-id, last-event-id",
          methods: "GET, POST, DELETE, OPTIONS",
          origin: "*",
        },
        route: MCP_PATH,
      })(request, env, ctx)
    }

    if (url.pathname === "/" && request.method === "GET") {
      return Response.json({
        bridgeEndpoint: "/agent-bridge",
        healthEndpoint: HEALTH_PATH,
        mcpEndpoint: MCP_PATH,
        name: AGENT_MCP_SERVER_NAME,
        public: true,
        transport: "streamable-http",
        version: AGENT_MCP_PROTOCOL_VERSION,
      })
    }

    return Response.json({ error: "Not found" }, { status: 404 })
  },
} satisfies ExportedHandler<Env>
