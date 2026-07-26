import type * as Party from "partykit/server"

import {
  AGENT_BRIDGE_PROTOCOL_VERSION,
  ActiveEditorSummarySchema,
  BridgeClientMessageSchema,
  BridgeErrorCode,
  BridgeRequestSchema,
  BridgeRoomIdSchema,
  BridgeRouterRequestSchema,
  BridgeTargetSchema,
  BridgeTicketClaimsSchema,
  LEGACY_AGENT_BRIDGE_PROTOCOL_VERSION,
  LegacyBridgeClientMessageSchema,
  createBridgeErrorResponse,
  type ActiveEditorResolution,
  type ActiveEditorSelectionSource,
  type ActiveEditorSummary,
  type BridgeRequest,
  type BridgeResponse,
  type BridgeTarget,
} from "@workspace/agent-contracts"
import { jwtVerify } from "jose"

import { hashRoomId, isAllowedOrigin, secretsMatch } from "./security"

const MAX_REQUEST_BODY_BYTES = 1_048_576
const MAX_PENDING_PER_EDITOR = 4
const MAX_PENDING_PER_USER = 16
const REQUEST_TIMEOUT_MS = 15_000
const PRESENCE_MAX_AGE_MS = 45_000
const AUTHENTICATE_TIMEOUT_MS = 5_000
const AUTHORIZATION_LIFETIME_MS = 5 * 60_000
const SELECTION_LIFETIME_MS = 24 * 60 * 60_000
const TICKET_REPLAY_STORAGE_KEY = "bridge-ticket-replay-v1"
const SELECTION_STORAGE_KEY = "bridge-selections-v1"
const MAX_STORED_TICKET_IDS = 512
const MAX_STORED_SELECTIONS = 128

type PendingResult = {
  response: BridgeResponse
  status: number
}

type PendingRequest = {
  finish: (result: PendingResult) => void
  startedAt: number
  target: BridgeTarget
}

type LegacyEditorConnectionState = {
  active: boolean
  connectedAt: number
  kind: "legacy-editor"
  lastSeenAt: number
  sessionId: string
}

type PendingEditorConnectionState = {
  connectedAt: number
  kind: "pending-editor"
}

type UserEditorConnectionState = {
  authorizedUntil: number
  browserSessionId: string
  clientId: string
  connectedAt: number
  documentId: string
  focused: boolean
  kind: "user-editor"
  lastInteractionAt: number
  lastSeenAt: number
  ownerId: string
  title: string
  visible: boolean
}

export type EditorConnectionState =
  | LegacyEditorConnectionState
  | PendingEditorConnectionState
  | UserEditorConnectionState

type UserEditorConnection = {
  connection: Party.Connection<EditorConnectionState>
  state: UserEditorConnectionState
}

type LegacyEditorConnection = {
  connection: Party.Connection<EditorConnectionState>
  state: LegacyEditorConnectionState
}

type StoredSelections = Record<
  string,
  { documentId: string; expiresAt: number }
>

type StoredTicketIds = Record<string, number>

class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
  }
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

function isLegacyState(
  state: EditorConnectionState | null | undefined
): state is LegacyEditorConnectionState {
  return state?.kind === "legacy-editor"
}

function isUserState(
  state: EditorConnectionState | null | undefined
): state is UserEditorConnectionState {
  return state?.kind === "user-editor"
}

function editorSummary(
  editor: UserEditorConnection,
  selected = false
): ActiveEditorSummary {
  return ActiveEditorSummarySchema.parse({
    browserSessionId: editor.state.browserSessionId,
    clientId: editor.state.clientId,
    connectedAt: editor.state.connectedAt,
    documentId: editor.state.documentId,
    focused: editor.state.focused,
    lastInteractionAt: editor.state.lastInteractionAt,
    selected,
    title: editor.state.title,
    visible: editor.state.visible,
  })
}

function resolution(
  editor: UserEditorConnection,
  selectionSource: ActiveEditorSelectionSource
): ActiveEditorResolution {
  return {
    editor: editorSummary(editor, selectionSource === "explicit"),
    selectionSource,
    target: {
      browserSessionId: editor.state.browserSessionId,
      clientId: editor.state.clientId,
      documentId: editor.state.documentId,
    },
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
    connection: Party.Connection<EditorConnectionState>,
    context: Party.ConnectionContext
  ) {
    const url = new URL(context.request.url)
    const protocolVersion = url.searchParams.get("protocolVersion")?.trim()
    if (protocolVersion === LEGACY_AGENT_BRIDGE_PROTOCOL_VERSION) {
      await this.connectLegacy(connection, url)
      return
    }
    if (
      protocolVersion !== AGENT_BRIDGE_PROTOCOL_VERSION ||
      !BridgeRoomIdSchema.safeParse(this.room.id).success
    ) {
      connection.close(4002, "INVALID_HANDSHAKE")
      return
    }

    const connectedAt = Date.now()
    connection.setState({
      connectedAt,
      kind: "pending-editor",
    })
    setTimeout(() => {
      if (connection.state?.kind === "pending-editor") {
        connection.close(4003, "AUTHENTICATION_REQUIRED")
      }
    }, AUTHENTICATE_TIMEOUT_MS)
  }

  async onMessage(
    message: string | ArrayBuffer,
    sender: Party.Connection<EditorConnectionState>
  ) {
    if (typeof message !== "string") return
    let payload: unknown
    try {
      payload = JSON.parse(message) as unknown
    } catch {
      await this.log("bridge.protocol.rejected", {
        resultClass: "invalid_json",
      })
      return
    }

    if (isLegacyState(sender.state)) {
      await this.handleLegacyMessage(payload, sender)
      return
    }

    const parsed = BridgeClientMessageSchema.safeParse(payload)
    if (!parsed.success) {
      await this.log("bridge.protocol.rejected", {
        resultClass: "invalid_message",
      })
      return
    }
    if (parsed.data.type === "bridge.authenticate") {
      await this.authenticateUserConnection(sender, parsed.data.ticket)
      return
    }

    const active = sender.state
    if (!isUserState(active)) return
    if (active.authorizedUntil <= Date.now()) {
      sender.close(4003, "AUTHORIZATION_EXPIRED")
      return
    }
    if (parsed.data.type === "bridge.presence") {
      const focusChanged =
        active.focused !== parsed.data.focused ||
        active.visible !== parsed.data.visible
      sender.setState({
        ...active,
        focused: parsed.data.focused,
        lastInteractionAt: Math.max(
          active.lastInteractionAt,
          parsed.data.lastInteractionAt
        ),
        lastSeenAt: Date.now(),
        title: parsed.data.title ?? active.title,
        visible: parsed.data.visible,
      })
      if (focusChanged) {
        await this.log("bridge.presence.changed", {
          resultClass:
            parsed.data.focused && parsed.data.visible ? "active" : "inactive",
        })
      }
      return
    }

    const pending = this.pending.get(parsed.data.response.id)
    if (
      !pending ||
      pending.target.browserSessionId !== active.browserSessionId ||
      pending.target.documentId !== active.documentId ||
      pending.target.clientId !== active.clientId
    ) {
      return
    }
    pending.finish({ response: parsed.data.response, status: 200 })
  }

  async onClose(connection: Party.Connection<EditorConnectionState>) {
    await this.clearConnection(connection)
  }

  async onError(connection: Party.Connection<EditorConnectionState>) {
    await this.clearConnection(connection)
  }

  async onRequest(request: Party.Request) {
    const startedAt = Date.now()
    try {
      if (!(await this.authorizeServiceRequest(request))) {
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
        return json(this.legacySummary())
      }
      if (request.method !== "POST") {
        return new Response(null, {
          headers: { allow: "GET, POST" },
          status: 405,
        })
      }

      const payload = await readJson(request)
      const routerRequest = BridgeRouterRequestSchema.safeParse(payload)
      if (routerRequest.success) {
        return await this.handleRouterRequest(
          routerRequest.data,
          request.signal
        )
      }
      const legacyRequest = BridgeRequestSchema.safeParse(payload)
      if (legacyRequest.success) {
        return await this.dispatchLegacy(legacyRequest.data, request.signal)
      }
      return json(
        createBridgeErrorResponse(
          "unknown",
          BridgeErrorCode.InvalidRequest,
          "Invalid bridge request."
        ),
        400
      )
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 500
      await this.log("bridge.request.failed", {
        durationMs: Date.now() - startedAt,
        resultClass: status === 500 ? "exception" : "invalid_request",
      })
      return json(
        createBridgeErrorResponse(
          "unknown",
          BridgeErrorCode.InvalidRequest,
          error instanceof RequestError
            ? error.message
            : "Internal realtime bridge error."
        ),
        status
      )
    }
  }

  private async authorizeServiceRequest(request: Party.Request) {
    const expected = String(this.room.env.PARTYKIT_BRIDGE_SECRET ?? "")
    if (expected.length < 32) return false
    return secretsMatch(
      request.headers.get("authorization") ?? "",
      `Bearer ${expected}`
    )
  }

  private async connectLegacy(
    connection: Party.Connection<EditorConnectionState>,
    url: URL
  ) {
    const roomId = BridgeRoomIdSchema.safeParse(this.room.id)
    const sessionId = url.searchParams.get("sessionId")?.trim()
    const clientName = url.searchParams.get("clientName")?.trim()
    if (!roomId.success || !sessionId || !clientName) {
      connection.close(4002, "INVALID_HANDSHAKE")
      return
    }

    const previous = this.getActiveLegacyEditor()
    if (previous && previous.connection.id !== connection.id) {
      previous.connection.setState({ ...previous.state, active: false })
      previous.connection.send(
        JSON.stringify({
          reason: "SESSION_REPLACED",
          type: "bridge.replaced",
        })
      )
      previous.connection.close(4000, "SESSION_REPLACED")
      this.failPendingForTarget(
        previous.state.sessionId,
        BridgeErrorCode.BridgeDisconnected,
        "The active editor connection was replaced.",
        503
      )
    }
    const now = Date.now()
    connection.setState({
      active: true,
      connectedAt: now,
      kind: "legacy-editor",
      lastSeenAt: now,
      sessionId,
    })
    connection.send(
      JSON.stringify({
        protocolVersion: LEGACY_AGENT_BRIDGE_PROTOCOL_VERSION,
        roomId: roomId.data,
        sessionId,
        type: "bridge.ready",
      })
    )
  }

  private async handleLegacyMessage(
    payload: unknown,
    sender: Party.Connection<EditorConnectionState>
  ) {
    const active = this.getActiveLegacyEditor()
    if (active?.connection.id !== sender.id) return
    const parsed = LegacyBridgeClientMessageSchema.safeParse(payload)
    if (!parsed.success) return
    sender.setState({ ...active.state, lastSeenAt: Date.now() })
    const pending = this.pending.get(parsed.data.response.id)
    if (
      !pending ||
      pending.target.browserSessionId !== active.state.sessionId
    ) {
      return
    }
    pending.finish({ response: parsed.data.response, status: 200 })
  }

  private async authenticateUserConnection(
    connection: Party.Connection<EditorConnectionState>,
    ticket: string
  ) {
    try {
      const claims = await this.verifyTicket(ticket)
      if (claims.bridgeRoomId !== this.room.id) {
        throw new Error("Ticket targets another room.")
      }
      const existing = connection.state
      if (isUserState(existing)) {
        if (
          existing.ownerId !== claims.sub ||
          existing.documentId !== claims.documentId ||
          existing.clientId !== claims.clientId ||
          existing.browserSessionId !== claims.browserSessionId
        ) {
          throw new Error("Reauthorization identity changed.")
        }
        connection.setState({
          ...existing,
          authorizedUntil: Date.now() + AUTHORIZATION_LIFETIME_MS,
          lastSeenAt: Date.now(),
          title: claims.title,
        })
        return
      }

      for (const previous of this.getUserEditors()) {
        if (
          previous.state.documentId !== claims.documentId ||
          previous.connection.id === connection.id
        ) {
          continue
        }
        this.failPendingForTarget(
          previous.state.browserSessionId,
          BridgeErrorCode.TargetDisconnected,
          "The document editor connection was replaced.",
          503
        )
        previous.connection.send(
          JSON.stringify({
            reason: "DOCUMENT_SESSION_REPLACED",
            type: "bridge.replaced",
          })
        )
        previous.connection.close(4000, "DOCUMENT_SESSION_REPLACED")
      }

      const now = Date.now()
      connection.setState({
        authorizedUntil: now + AUTHORIZATION_LIFETIME_MS,
        browserSessionId: claims.browserSessionId,
        clientId: claims.clientId,
        connectedAt: now,
        documentId: claims.documentId,
        focused: false,
        kind: "user-editor",
        lastInteractionAt: 0,
        lastSeenAt: now,
        ownerId: claims.sub,
        title: claims.title,
        visible: true,
      })
      connection.send(
        JSON.stringify({
          bridgeRoomId: this.room.id,
          browserSessionId: claims.browserSessionId,
          documentId: claims.documentId,
          protocolVersion: AGENT_BRIDGE_PROTOCOL_VERSION,
          type: "bridge.ready",
        })
      )
      await this.log("bridge.room.connected", { resultClass: "success" })
    } catch {
      connection.close(4003, "INVALID_TICKET")
      await this.log("bridge.ticket.rejected", {
        resultClass: "invalid_ticket",
      })
    }
  }

  private async verifyTicket(ticket: string) {
    const current = String(
      this.room.env.PARTYKIT_TICKET_SIGNING_KEY_CURRENT ?? ""
    )
    const previous = String(
      this.room.env.PARTYKIT_TICKET_SIGNING_KEY_PREVIOUS ?? ""
    )
    const keys = [current, previous].filter((key) => key.length >= 32)
    if (!keys.length) throw new Error("Ticket keys are not configured.")

    let payload: Record<string, unknown> | null = null
    let lastError: unknown
    for (const key of keys) {
      try {
        const verified = await jwtVerify(
          ticket,
          new TextEncoder().encode(key),
          {
            algorithms: ["HS256"],
            audience: "designer-partykit",
            issuer: "designer-agent",
          }
        )
        payload = verified.payload
        break
      } catch (error) {
        lastError = error
      }
    }
    if (!payload) throw lastError ?? new Error("Invalid ticket.")
    const claims = BridgeTicketClaimsSchema.parse(payload)
    await this.consumeTicketId(claims.jti, claims.exp * 1_000)
    return claims
  }

  private async consumeTicketId(jti: string, expiresAt: number) {
    const now = Date.now()
    const stored =
      (await this.room.storage.get<StoredTicketIds>(
        TICKET_REPLAY_STORAGE_KEY
      )) ?? {}
    const activeEntries = Object.entries(stored)
      .filter(([, expiry]) => expiry > now)
      .slice(-(MAX_STORED_TICKET_IDS - 1))
    const active = Object.fromEntries(activeEntries)
    if (active[jti]) throw new Error("Ticket was already used.")
    active[jti] = expiresAt
    await this.room.storage.put(TICKET_REPLAY_STORAGE_KEY, active)
  }

  private getUserEditors(now = Date.now()) {
    const editors: UserEditorConnection[] = []
    for (const connection of this.room.getConnections<EditorConnectionState>(
      "editor"
    )) {
      const state = connection.state
      if (
        !isUserState(state) ||
        state.authorizedUntil <= now ||
        now - state.lastSeenAt > PRESENCE_MAX_AGE_MS
      ) {
        continue
      }
      editors.push({ connection, state })
    }
    return editors
  }

  private async resolveTarget(
    routingKey: string,
    legacyDocumentId?: string
  ): Promise<
    | { ok: true; resolution: ActiveEditorResolution }
    | { error: { code: string; message: string }; ok: false }
  > {
    const editors = this.getUserEditors()
    if (!editors.length) {
      return {
        error: {
          code: BridgeErrorCode.NoActiveEditor,
          message: "No editable browser design is connected.",
        },
        ok: false,
      }
    }

    if (legacyDocumentId) {
      const editor = editors.find(
        ({ state }) => state.documentId === legacyDocumentId
      )
      return editor
        ? { ok: true, resolution: resolution(editor, "legacy") }
        : {
            error: {
              code: BridgeErrorCode.EditorNotConnected,
              message: "The configured design is not open for editing.",
            },
            ok: false,
          }
    }

    const selected = await this.selectedDocument(routingKey)
    if (selected) {
      const editor = editors.find(({ state }) => state.documentId === selected)
      return editor
        ? { ok: true, resolution: resolution(editor, "explicit") }
        : {
            error: {
              code: BridgeErrorCode.SelectedEditorDisconnected,
              message: "The explicitly selected design is no longer connected.",
            },
            ok: false,
          }
    }

    const focused = editors.filter(
      ({ state }) => state.focused && state.visible
    )
    if (focused.length === 1) {
      return { ok: true, resolution: resolution(focused[0]!, "focused") }
    }

    const ordered = [...editors].sort(
      (left, right) =>
        right.state.lastInteractionAt - left.state.lastInteractionAt
    )
    if (
      ordered[0] &&
      ordered[0].state.lastInteractionAt > 0 &&
      ordered[0].state.lastInteractionAt !== ordered[1]?.state.lastInteractionAt
    ) {
      return {
        ok: true,
        resolution: resolution(ordered[0], "last-active"),
      }
    }
    if (editors.length === 1) {
      return { ok: true, resolution: resolution(editors[0]!, "sole") }
    }
    return {
      error: {
        code: BridgeErrorCode.MultipleActiveEditors,
        message:
          "Multiple editable designs are connected. Focus one or select it explicitly.",
      },
      ok: false,
    }
  }

  private async handleRouterRequest(
    request: ReturnType<typeof BridgeRouterRequestSchema.parse>,
    signal: Party.Request["signal"]
  ) {
    switch (request.type) {
      case "router.resolve": {
        const result = await this.resolveTarget(
          request.routingKey,
          request.legacyDocumentId
        )
        await this.log("bridge.target.resolved", {
          resultClass: result.ok
            ? result.resolution.selectionSource
            : result.error.code,
        })
        return json(result)
      }
      case "router.summary": {
        const result = await this.resolveTarget(
          request.routingKey,
          request.legacyDocumentId
        )
        const selected = await this.selectedDocument(request.routingKey)
        const editors = this.getUserEditors().map((editor) =>
          editorSummary(editor, editor.state.documentId === selected)
        )
        return json({
          active: result.ok ? result.resolution : null,
          ambiguous:
            !result.ok &&
            result.error.code === BridgeErrorCode.MultipleActiveEditors,
          editors,
        })
      }
      case "router.select": {
        const exists = this.getUserEditors().some(
          ({ state }) => state.documentId === request.documentId
        )
        if (!exists) {
          return json({
            error: {
              code: BridgeErrorCode.EditorNotConnected,
              message: "The requested design is not connected for editing.",
            },
            ok: false,
          })
        }
        await this.storeSelection(request.routingKey, request.documentId)
        return json(
          await this.resolveTarget(request.routingKey, request.legacyDocumentId)
        )
      }
      case "router.clear-selection":
        await this.clearSelection(request.routingKey)
        return json(
          await this.resolveTarget(request.routingKey, request.legacyDocumentId)
        )
      case "router.dispatch":
        return this.dispatchTarget(request.request, request.target, signal)
      case "router.revoke": {
        let revoked = 0
        for (const editor of this.getUserEditors()) {
          if (
            editor.state.documentId !== request.documentId ||
            (request.clientId && editor.state.clientId !== request.clientId)
          ) {
            continue
          }
          revoked += 1
          editor.connection.close(4004, "LEASE_REVOKED")
          this.failPendingForTarget(
            editor.state.browserSessionId,
            BridgeErrorCode.LeaseLost,
            "The document editing lease was revoked.",
            409
          )
        }
        return json({ ok: true, revoked })
      }
    }
  }

  private pendingForTarget(browserSessionId: string) {
    let count = 0
    for (const pending of this.pending.values()) {
      if (pending.target.browserSessionId === browserSessionId) count += 1
    }
    return count
  }

  private dispatchTarget(
    request: BridgeRequest,
    target: BridgeTarget,
    signal: Party.Request["signal"]
  ) {
    const parsedTarget = BridgeTargetSchema.parse(target)
    const active = this.getUserEditors().find(
      ({ state }) =>
        state.browserSessionId === parsedTarget.browserSessionId &&
        state.documentId === parsedTarget.documentId &&
        state.clientId === parsedTarget.clientId
    )
    if (!active) {
      return json(
        createBridgeErrorResponse(
          request.id,
          BridgeErrorCode.TargetDisconnected,
          "The captured editor target is no longer connected."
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
    if (
      this.pending.size >= MAX_PENDING_PER_USER ||
      this.pendingForTarget(target.browserSessionId) >= MAX_PENDING_PER_EDITOR
    ) {
      return json(
        createBridgeErrorResponse(
          request.id,
          BridgeErrorCode.Busy,
          "The editor bridge is busy."
        ),
        429
      )
    }
    return this.waitForBrowserResponse(
      request,
      parsedTarget,
      active.connection,
      signal,
      {
        request,
        target: parsedTarget,
        type: "bridge.request",
      }
    )
  }

  private dispatchLegacy(
    request: BridgeRequest,
    signal: Party.Request["signal"]
  ) {
    const active = this.getActiveLegacyEditor()
    if (!active) {
      return json(
        createBridgeErrorResponse(
          request.id,
          BridgeErrorCode.BridgeDisconnected,
          "No active editor bridge session is connected."
        ),
        503
      )
    }
    const target = {
      browserSessionId: active.state.sessionId,
      clientId: "00000000-0000-4000-8000-000000000000",
      documentId: this.room.id,
    }
    return this.waitForBrowserResponse(
      request,
      target,
      active.connection,
      signal,
      { request, type: "bridge.request" }
    )
  }

  private waitForBrowserResponse(
    request: BridgeRequest,
    target: BridgeTarget,
    connection: Party.Connection<EditorConnectionState>,
    signal: Party.Request["signal"],
    message: unknown
  ) {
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
        finish({
          response: createBridgeErrorResponse(
            request.id,
            BridgeErrorCode.Timeout,
            "Bridge request timed out."
          ),
          status: 504,
        })
      }, REQUEST_TIMEOUT_MS)
      this.pending.set(request.id, { finish, startedAt, target })
      signal.addEventListener("abort", cancel, { once: true })
      try {
        connection.send(JSON.stringify(message))
      } catch {
        finish({
          response: createBridgeErrorResponse(
            request.id,
            BridgeErrorCode.TargetDisconnected,
            "The editor connection closed before delivery."
          ),
          status: 503,
        })
      }
    })
  }

  private async selectedDocument(routingKey: string) {
    const selections = await this.readSelections()
    return selections[routingKey]?.documentId ?? null
  }

  private async readSelections() {
    const now = Date.now()
    const stored =
      (await this.room.storage.get<StoredSelections>(SELECTION_STORAGE_KEY)) ??
      {}
    return Object.fromEntries(
      Object.entries(stored)
        .filter(([, value]) => value.expiresAt > now)
        .slice(-MAX_STORED_SELECTIONS)
    )
  }

  private async storeSelection(routingKey: string, documentId: string) {
    const selections = await this.readSelections()
    selections[routingKey] = {
      documentId,
      expiresAt: Date.now() + SELECTION_LIFETIME_MS,
    }
    await this.room.storage.put(SELECTION_STORAGE_KEY, selections)
  }

  private async clearSelection(routingKey: string) {
    const selections = await this.readSelections()
    delete selections[routingKey]
    await this.room.storage.put(SELECTION_STORAGE_KEY, selections)
  }

  private getActiveLegacyEditor(): LegacyEditorConnection | null {
    let active: LegacyEditorConnection | null = null
    for (const connection of this.room.getConnections<EditorConnectionState>(
      "editor"
    )) {
      const state = connection.state
      if (!isLegacyState(state) || !state.active) continue
      if (!active || state.connectedAt > active.state.connectedAt) {
        active = { connection, state }
      }
    }
    return active
  }

  private legacySummary() {
    const active = this.getActiveLegacyEditor()
    if (!active) {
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

  private failPendingForTarget(
    browserSessionId: string,
    code: string,
    message: string,
    status: number
  ) {
    for (const [requestId, pending] of this.pending) {
      if (pending.target.browserSessionId !== browserSessionId) continue
      pending.finish({
        response: createBridgeErrorResponse(requestId, code, message),
        status,
      })
    }
  }

  private failPendingForLegacy(code: string, message: string, status: number) {
    const active = this.getActiveLegacyEditor()
    if (!active) return
    this.failPendingForTarget(active.state.sessionId, code, message, status)
  }

  private async clearConnection(
    connection: Party.Connection<EditorConnectionState>
  ) {
    const state = connection.state
    if (isUserState(state)) {
      this.failPendingForTarget(
        state.browserSessionId,
        BridgeErrorCode.TargetDisconnected,
        "The captured editor target disconnected.",
        503
      )
      await this.log("bridge.room.disconnected", {
        resultClass: "disconnected",
      })
    } else if (isLegacyState(state) && state.active) {
      this.failPendingForTarget(
        state.sessionId,
        BridgeErrorCode.BridgeDisconnected,
        "The active editor connection closed.",
        503
      )
    }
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
