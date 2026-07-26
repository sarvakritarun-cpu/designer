import type * as Party from "partykit/server"

import {
  AGENT_BRIDGE_PROTOCOL_VERSION,
  BridgeClientMessageSchema,
  BridgeErrorCode,
  BridgeRequestSchema,
  BridgeRoomIdSchema,
  createBridgeErrorResponse,
  type BridgeRequest,
  type BridgeResponse,
} from "@workspace/agent-contracts"

import { hashRoomId, isAllowedOrigin, secretsMatch } from "./security"

const MAX_REQUEST_BODY_BYTES = 1_048_576
const MAX_PENDING_REQUESTS = 4
const REQUEST_TIMEOUT_MS = 15_000

type PendingResult = {
  response: BridgeResponse
  status: number
}

type PendingRequest = {
  finish: (result: PendingResult) => void
  sessionId: string
  startedAt: number
}

type ActiveEditor = {
  connectedAt: number
  lastSeenAt: number
  sessionId: string
}

type EditorConnectionState = ActiveEditor & {
  active: boolean
  kind: "editor"
}

type ActiveEditorConnection = {
  connection: Party.Connection<EditorConnectionState>
  state: EditorConnectionState
}

function isEditorConnectionState(
  state: unknown
): state is EditorConnectionState {
  if (typeof state !== "object" || state === null) return false
  const value = state as Record<string, unknown>
  return (
    value.kind === "editor" &&
    typeof value.active === "boolean" &&
    typeof value.connectedAt === "number" &&
    typeof value.lastSeenAt === "number" &&
    typeof value.sessionId === "string"
  )
}

function json(body: unknown, status = 200) {
  return Response.json(body, {
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8",
    },
    status,
  })
}

async function readJson(request: Party.Request) {
  const declaredLength = Number(request.headers.get("content-length"))
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > MAX_REQUEST_BODY_BYTES
  ) {
    throw new RequestError("Request body exceeds 1 MiB.", 413)
  }

  const bytes = await request.arrayBuffer()
  if (bytes.byteLength > MAX_REQUEST_BODY_BYTES) {
    throw new RequestError("Request body exceeds 1 MiB.", 413)
  }

  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown
  } catch {
    throw new RequestError("Request body must be valid JSON.", 400)
  }
}

class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
  }
}

export default class DesignerBridgeServer implements Party.Server {
  readonly options = { hibernate: true }

  private readonly pending = new Map<string, PendingRequest>()

  constructor(readonly room: Party.Room) {}

  static onFetch(request: Request): Response | null {
    const pathname = new URL(request.url).pathname
    if (
      (request.method !== "GET" && request.method !== "HEAD") ||
      (pathname !== "/" && pathname !== "/health")
    ) {
      return null
    }

    const body = {
      protocolVersion: AGENT_BRIDGE_PROTOCOL_VERSION,
      service: "designer-realtime",
      status: "ok",
      transport: "partykit",
    }
    return request.method === "HEAD"
      ? new Response(null, {
          headers: {
            "cache-control": "no-store",
            "content-type": "application/json; charset=utf-8",
          },
          status: 200,
        })
      : json(body)
  }

  static onBeforeConnect(
    request: Party.Request,
    lobby: Party.Lobby
  ): Party.Request | Response {
    if (
      !isAllowedOrigin(
        request.headers.get("origin"),
        String(lobby.env.PARTYKIT_ALLOWED_ORIGINS ?? "")
      )
    ) {
      return new Response("Origin is not allowed.", { status: 403 })
    }
    return request
  }

  getConnectionTags() {
    return ["editor"]
  }

  async onConnect(
    connection: Party.Connection,
    context: Party.ConnectionContext
  ) {
    const url = new URL(context.request.url)
    const roomId = BridgeRoomIdSchema.safeParse(this.room.id)
    const sessionId = url.searchParams.get("sessionId")?.trim()
    const clientName = url.searchParams.get("clientName")?.trim()
    const protocolVersion = url.searchParams.get("protocolVersion")?.trim()

    if (
      !roomId.success ||
      !sessionId ||
      !clientName ||
      protocolVersion !== AGENT_BRIDGE_PROTOCOL_VERSION
    ) {
      connection.close(4002, "INVALID_HANDSHAKE")
      return
    }

    const previous = this.getActiveEditor()
    if (previous && previous.connection.id !== connection.id) {
      previous.connection.setState({
        ...previous.state,
        active: false,
        lastSeenAt: Date.now(),
      })
      previous.connection.send(
        JSON.stringify({
          reason: "SESSION_REPLACED",
          type: "bridge.replaced",
        })
      )
      previous.connection.close(4000, "SESSION_REPLACED")
      this.failPending(
        BridgeErrorCode.BridgeDisconnected,
        "The active editor connection was replaced.",
        503
      )
    }

    const now = Date.now()
    connection.setState({
      active: true,
      connectedAt:
        previous?.state.sessionId === sessionId
          ? previous.state.connectedAt
          : now,
      kind: "editor",
      lastSeenAt: now,
      sessionId,
    } satisfies EditorConnectionState)
    connection.send(
      JSON.stringify({
        protocolVersion: AGENT_BRIDGE_PROTOCOL_VERSION,
        roomId: roomId.data,
        sessionId,
        type: "bridge.ready",
      })
    )
    await this.log("bridge.room.connected", { resultClass: "success" })
  }

  async onMessage(message: string | ArrayBuffer, sender: Party.Connection) {
    const active = this.getActiveEditor()
    if (typeof message !== "string" || active?.connection.id !== sender.id) {
      return
    }

    let payload: unknown
    try {
      payload = JSON.parse(message) as unknown
    } catch {
      await this.log("bridge.protocol.rejected", {
        resultClass: "invalid_json",
      })
      return
    }

    const parsed = BridgeClientMessageSchema.safeParse(payload)
    if (!parsed.success) {
      await this.log("bridge.protocol.rejected", {
        resultClass: "invalid_message",
      })
      return
    }

    sender.setState({
      ...active.state,
      lastSeenAt: Date.now(),
    } satisfies EditorConnectionState)
    const pending = this.pending.get(parsed.data.response.id)
    if (!pending || pending.sessionId !== active.state.sessionId) return

    pending.finish({ response: parsed.data.response, status: 200 })
  }

  async onClose(connection: Party.Connection) {
    await this.clearConnection(connection)
  }

  async onError(connection: Party.Connection) {
    await this.clearConnection(connection)
  }

  async onRequest(request: Party.Request) {
    const startedAt = Date.now()
    try {
      const authorization = request.headers.get("authorization") ?? ""
      const expected = String(this.room.env.PARTYKIT_BRIDGE_SECRET ?? "")
      if (expected.length < 32) {
        return json(
          createBridgeErrorResponse(
            "unknown",
            BridgeErrorCode.BridgeDisconnected,
            "Realtime bridge service secret is not configured."
          ),
          503
        )
      }
      if (
        !(await secretsMatch(
          authorization,
          expected ? `Bearer ${expected}` : ""
        ))
      ) {
        return json({ error: "Unauthorized" }, 401)
      }

      if (!BridgeRoomIdSchema.safeParse(this.room.id).success) {
        return json(
          createBridgeErrorResponse(
            "unknown",
            BridgeErrorCode.InvalidRequest,
            "Room ID must be a UUID."
          ),
          400
        )
      }

      if (request.method === "GET") {
        return json(this.summary())
      }
      if (request.method !== "POST") {
        return new Response(null, {
          headers: { allow: "GET, POST" },
          status: 405,
        })
      }

      const payload = await readJson(request)
      const parsed = BridgeRequestSchema.safeParse(payload)
      if (!parsed.success) {
        return json(
          createBridgeErrorResponse(
            "unknown",
            BridgeErrorCode.InvalidRequest,
            "Invalid bridge request."
          ),
          400
        )
      }
      return await this.dispatch(parsed.data, request.signal)
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 500
      const message =
        error instanceof RequestError
          ? error.message
          : "Internal realtime bridge error."
      await this.log("bridge.request.failed", {
        durationMs: Date.now() - startedAt,
        resultClass: status === 500 ? "exception" : "invalid_request",
      })
      return json(
        createBridgeErrorResponse(
          "unknown",
          BridgeErrorCode.InvalidRequest,
          message
        ),
        status
      )
    }
  }

  private dispatch(request: BridgeRequest, signal: Party.Request["signal"]) {
    const active = this.getActiveEditor()
    const connection = active?.connection

    if (!active || !connection) {
      return json(
        createBridgeErrorResponse(
          request.id,
          BridgeErrorCode.BridgeDisconnected,
          "No active editor bridge session is connected."
        ),
        503
      )
    }
    if (this.pending.has(request.id)) {
      return json(
        createBridgeErrorResponse(
          request.id,
          BridgeErrorCode.InvalidRequest,
          "A request with this ID is already pending."
        ),
        400
      )
    }
    if (this.pending.size >= MAX_PENDING_REQUESTS) {
      void this.log("bridge.request.busy", { resultClass: "busy" })
      return json(
        createBridgeErrorResponse(
          request.id,
          BridgeErrorCode.Busy,
          "The editor bridge already has four pending requests."
        ),
        429
      )
    }

    const startedAt = Date.now()
    return new Promise<Response>((resolve) => {
      let completed = false
      const finish = (result: PendingResult) => {
        if (completed) return
        completed = true
        clearTimeout(timer)
        signal.removeEventListener("abort", cancel)
        this.pending.delete(request.id)
        void this.log("bridge.request.completed", {
          durationMs: Date.now() - startedAt,
          resultClass: result.response.ok
            ? "success"
            : result.response.error.code,
        })
        resolve(json(result.response, result.status))
      }
      const cancel = () =>
        finish({
          response: createBridgeErrorResponse(
            request.id,
            BridgeErrorCode.BridgeDisconnected,
            "The requesting client disconnected."
          ),
          status: 503,
        })
      const timer = setTimeout(() => {
        void this.log("bridge.request.timeout", { resultClass: "timeout" })
        finish({
          response: createBridgeErrorResponse(
            request.id,
            BridgeErrorCode.Timeout,
            "Bridge request timed out."
          ),
          status: 504,
        })
      }, REQUEST_TIMEOUT_MS)

      this.pending.set(request.id, {
        finish,
        sessionId: active.state.sessionId,
        startedAt,
      })
      signal.addEventListener("abort", cancel, { once: true })

      try {
        connection.send(JSON.stringify({ request, type: "bridge.request" }))
        void this.log("bridge.request.accepted", {
          resultClass: "accepted",
        })
      } catch {
        finish({
          response: createBridgeErrorResponse(
            request.id,
            BridgeErrorCode.BridgeDisconnected,
            "The editor connection closed before delivery."
          ),
          status: 503,
        })
      }
    })
  }

  private summary() {
    const active = this.getActiveEditor()
    const connection = active?.connection
    if (!active || !connection) {
      return {
        connectedAt: null,
        lastSeenAt: null,
        sessionId: null,
        state: "disconnected" as const,
      }
    }
    return {
      connectedAt: active.state.connectedAt,
      lastSeenAt: active.state.lastSeenAt,
      sessionId: active.state.sessionId,
      state: "connected" as const,
    }
  }

  private getActiveEditor(): ActiveEditorConnection | null {
    let active: ActiveEditorConnection | null = null
    for (const connection of this.room.getConnections<EditorConnectionState>(
      "editor"
    )) {
      const state = connection.state
      if (!isEditorConnectionState(state) || !state.active) continue
      if (
        !active ||
        state.connectedAt > active.state.connectedAt ||
        (state.connectedAt === active.state.connectedAt &&
          connection.id > active.connection.id)
      ) {
        active = { connection, state }
      }
    }
    return active
  }

  private failPending(code: string, message: string, status: number) {
    for (const [requestId, pending] of this.pending) {
      pending.finish({
        response: createBridgeErrorResponse(requestId, code, message),
        status,
      })
    }
  }

  private async clearConnection(connection: Party.Connection) {
    const state = connection.state
    if (!isEditorConnectionState(state) || !state.active) return
    this.failPending(
      BridgeErrorCode.BridgeDisconnected,
      "The active editor connection closed.",
      503
    )
    await this.log("bridge.room.disconnected", {
      resultClass: "disconnected",
    })
  }

  private async log(
    event: string,
    details: { durationMs?: number; resultClass: string }
  ) {
    console.info(
      JSON.stringify({
        ...details,
        event,
        pendingCount: this.pending.size,
        roomHash: await hashRoomId(this.room.id),
      })
    )
  }
}
