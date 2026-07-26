/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react"

import type { Editor } from "@open-pencil/core/editor"
import {
  AGENT_BRIDGE_PROTOCOL_VERSION,
  BridgeServerMessageSchema,
  CreateAgentBridgeTicketResponseSchema,
  LEGACY_AGENT_BRIDGE_PROTOCOL_VERSION,
  LegacyBridgeServerMessageSchema,
  type BridgeResponse,
} from "@workspace/agent-contracts"
import PartySocket from "partysocket"

import {
  createAgentBridgeErrorResponse,
  isAgentBridgeResponse,
  isAgentBridgeRequest,
  isAuthenticateResult,
  type AgentBridgeRequest,
  type AgentBridgeResponse,
} from "./protocol"
import { handleAgentRequest } from "./read"

export type AgentBridgeStatus =
  | "disabled"
  | "connecting"
  | "authenticating"
  | "connected"
  | "reconnecting"
  | "replaced"
  | "disconnected"
  | "error"

export type AgentBridgeState = {
  connectedAt: number | null
  error: string | null
  sessionId: string
  status: AgentBridgeStatus
}

export type AgentBridgeOptions = {
  clientName?: string
  documentId?: string | null
  enabled?: boolean
  leaseCredential?: {
    clientId: string
    leaseToken: string
  } | null
  partykitHost?: string | null
  protocolVersion?: string
  reconnect?: boolean
  routingMode?: "document" | "user"
  roomId?: string | null
  sessionId?: string
  title?: string
  transport?: "partykit" | "postgres"
  url?: string | null
}

const DEFAULT_PROTOCOL_VERSION = LEGACY_AGENT_BRIDGE_PROTOCOL_VERSION
const DEFAULT_RECONNECT_DELAYS = [250, 500, 1_000, 2_000, 5_000] as const
const MAX_CACHED_RESPONSES = 256

const BRIDGE_AUTH_PATH = "/agent-bridge/auth"
const BRIDGE_HEARTBEAT_PATH = "/agent-bridge/heartbeat"
const BRIDGE_REQUEST_PATH = "/agent-bridge/response"
const BRIDGE_STREAM_PATH = "/agent-bridge/stream"

function createSessionId() {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2)
  return `agent_bridge_${random}`
}

function createRequest(method: string, params?: unknown): AgentBridgeRequest {
  return {
    id: `req_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    method,
    params,
  }
}

function normalizeBridgeUrl(url: string) {
  return url.replace(/\/$/, "")
}

function toErrorState(error: string, sessionId: string) {
  return {
    connectedAt: null,
    error,
    sessionId,
    status: "error" as const,
  }
}

async function postBridgeMessage(url: string, path: string, message: unknown) {
  const response = await fetch(`${normalizeBridgeUrl(url)}${path}`, {
    body: JSON.stringify(message),
    headers: {
      "content-type": "application/json",
    },
    method: "POST",
  })

  if (!response.ok) {
    throw new Error(`Bridge request failed with status ${response.status}`)
  }

  return response.json()
}

function useLegacyAgentBridge(
  editor: Editor,
  options: AgentBridgeOptions = {}
): AgentBridgeState {
  const sessionId = useMemo(
    () => options.sessionId ?? createSessionId(),
    [options.sessionId]
  )
  const [state, setState] = useState<AgentBridgeState>({
    connectedAt: null,
    error: null,
    sessionId,
    status: "disabled",
  })

  useEffect(() => {
    void editor

    const enabled = options.enabled ?? true
    const reconnect = options.reconnect ?? true
    const url =
      options.url === "" && typeof window !== "undefined"
        ? window.location.origin
        : options.url
    const clientName = options.clientName ?? "open-pencil-react"
    const protocolVersion = options.protocolVersion ?? DEFAULT_PROTOCOL_VERSION

    if (!enabled) {
      setState({
        connectedAt: null,
        error: null,
        sessionId,
        status: "disabled",
      })
      return undefined
    }

    if (!url) {
      setState({
        connectedAt: null,
        error: "Agent bridge URL is not configured.",
        sessionId,
        status: "error",
      })
      return undefined
    }

    const bridgeUrl = normalizeBridgeUrl(url)
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let stopped = false
    let stream: EventSource | null = null
    let reconnectAttempt = 0
    let activeSessionId: string | null = null
    let shouldReconnect = true
    const responseCache = new Map<string, AgentBridgeResponse>()
    const inFlightResponses = new Map<string, Promise<AgentBridgeResponse>>()

    function clearTimers() {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer)
        heartbeatTimer = null
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
      }
    }

    function scheduleReconnect() {
      if (stopped || !reconnect || !shouldReconnect || reconnectTimer) {
        return
      }

      const delay =
        DEFAULT_RECONNECT_DELAYS[
          Math.min(reconnectAttempt, DEFAULT_RECONNECT_DELAYS.length - 1)
        ]
      reconnectAttempt += 1
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        void connect()
      }, delay)
    }

    function closeStream() {
      if (stream) {
        stream.close()
        stream = null
      }
    }

    function startHeartbeat(intervalMs: number) {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer)
      }

      heartbeatTimer = setInterval(() => {
        if (stopped || !activeSessionId) {
          return
        }

        void postBridgeMessage(bridgeUrl, BRIDGE_HEARTBEAT_PATH, {
          id: `hb_${Date.now()}`,
          method: "bridge.heartbeat",
          params: { sessionId: activeSessionId },
        }).catch(() => {
          if (stopped) return
          closeStream()
          setState({
            connectedAt: null,
            error: null,
            sessionId,
            status: "disconnected",
          })
          scheduleReconnect()
        })
      }, intervalMs)
    }

    function sendResponse(response: AgentBridgeResponse) {
      if (stopped || !activeSessionId) {
        return
      }

      void postBridgeMessage(bridgeUrl, BRIDGE_REQUEST_PATH, response).catch(
        (error) => {
          if (stopped) {
            return
          }

          setState((current) =>
            current.status === "error"
              ? current
              : toErrorState(String(error), sessionId)
          )
        }
      )
    }

    function cacheAndSendResponse(response: AgentBridgeResponse) {
      responseCache.delete(response.id)
      responseCache.set(response.id, response)
      while (responseCache.size > MAX_CACHED_RESPONSES) {
        const oldest = responseCache.keys().next().value
        if (typeof oldest !== "string") break
        responseCache.delete(oldest)
      }
      sendResponse(response)
    }

    function handleBridgeRequest(event: MessageEvent) {
      let parsed: unknown
      try {
        parsed = JSON.parse(event.data)
      } catch {
        setState((current) =>
          current.status === "error"
            ? current
            : toErrorState(
                "Agent bridge returned invalid request payload.",
                sessionId
              )
        )
        return
      }

      if (!isAgentBridgeRequest(parsed)) {
        setState((current) =>
          current.status === "error"
            ? current
            : toErrorState("Agent bridge sent an invalid request.", sessionId)
        )
        return
      }

      if (!activeSessionId) {
        return
      }

      const cached = responseCache.get(parsed.id)
      if (cached) {
        sendResponse(cached)
        return
      }

      const inFlight = inFlightResponses.get(parsed.id)
      if (inFlight) {
        void inFlight.then(sendResponse)
        return
      }

      const execution = Promise.resolve()
        .then(() => handleAgentRequest(editor, parsed))
        .catch((error) =>
          createAgentBridgeErrorResponse(
            parsed.id,
            "HANDLER_FAILED",
            error instanceof Error ? error.message : String(error)
          )
        )
      inFlightResponses.set(parsed.id, execution)
      void execution.then((response) => {
        inFlightResponses.delete(parsed.id)
        cacheAndSendResponse(response)
      })
    }

    function connectToStream(authenticatedSessionId: string) {
      const query = encodeURIComponent(authenticatedSessionId)
      const streamUrl = `${bridgeUrl}${BRIDGE_STREAM_PATH}?sessionId=${query}`
      const eventSource = new EventSource(streamUrl)
      stream = eventSource

      eventSource.addEventListener("request", handleBridgeRequest)

      eventSource.addEventListener("session-replaced", () => {
        shouldReconnect = false
        closeStream()
        setState({
          connectedAt: null,
          error: "Agent bridge session was replaced by a newer client.",
          sessionId,
          status: "error",
        })
      })

      eventSource.addEventListener("open", () => {
        if (stopped) {
          return
        }
        setState({
          connectedAt: Date.now(),
          error: null,
          sessionId,
          status: "connected",
        })
      })

      eventSource.onerror = () => {
        if (stopped) {
          return
        }

        closeStream()

        setState((current) => ({
          connectedAt: null,
          error: current.status === "error" ? current.error : null,
          sessionId,
          status: current.status === "error" ? "error" : "disconnected",
        }))
        scheduleReconnect()
      }
    }

    async function connect() {
      if (stopped) {
        return
      }

      setState({
        connectedAt: null,
        error: null,
        sessionId,
        status: "connecting",
      })

      try {
        const authRequest = createRequest("bridge.authenticate", {
          clientName,
          protocolVersion,
          sessionId,
        })
        const parsed = await postBridgeMessage(
          bridgeUrl,
          BRIDGE_AUTH_PATH,
          authRequest
        )

        if (stopped) {
          return
        }

        if (!isAgentBridgeResponse(parsed)) {
          setState(
            toErrorState(
              "Agent bridge returned an invalid authentication response.",
              sessionId
            )
          )
          return
        }

        if (parsed.id !== authRequest.id) {
          setState(
            toErrorState(
              "Agent bridge returned an unexpected response id.",
              sessionId
            )
          )
          return
        }

        if (!parsed.ok) {
          setState(toErrorState(parsed.error.message, sessionId))
          return
        }

        if (!isAuthenticateResult(parsed.result)) {
          setState(
            toErrorState(
              "Agent bridge returned an invalid auth result.",
              sessionId
            )
          )
          return
        }

        reconnectAttempt = 0
        activeSessionId = parsed.result.sessionId
        shouldReconnect = true

        connectToStream(activeSessionId)
        startHeartbeat(parsed.result.heartbeatIntervalMs)
      } catch (error) {
        if (stopped) {
          return
        }

        const message =
          error instanceof Error
            ? error.message
            : `Agent bridge ${error ? String(error) : "failed"}`

        setState({
          connectedAt: null,
          error: message,
          sessionId,
          status: "error",
        })
        scheduleReconnect()
      }
    }

    setState({
      connectedAt: null,
      error: null,
      sessionId,
      status: "authenticating",
    })
    void connect()

    return () => {
      stopped = true
      shouldReconnect = false
      clearTimers()
      closeStream()
    }
  }, [
    editor,
    options.clientName,
    options.enabled,
    options.protocolVersion,
    options.reconnect,
    options.url,
    sessionId,
  ])

  return state.sessionId === sessionId ? state : { ...state, sessionId }
}

function useLegacyPartyKitAgentBridge(
  editor: Editor,
  options: AgentBridgeOptions = {}
): AgentBridgeState {
  const sessionId = useMemo(
    () => options.sessionId ?? createSessionId(),
    [options.sessionId]
  )
  const [state, setState] = useState<AgentBridgeState>({
    connectedAt: null,
    error: null,
    sessionId,
    status: "disabled",
  })

  useEffect(() => {
    const enabled = options.enabled ?? true
    const host = options.partykitHost?.trim()
    const roomId = options.roomId?.trim()
    const clientName = options.clientName ?? "open-pencil-react"
    const protocolVersion = options.protocolVersion ?? DEFAULT_PROTOCOL_VERSION

    if (!enabled) {
      setState({
        connectedAt: null,
        error: null,
        sessionId,
        status: "disabled",
      })
      return undefined
    }
    if (!host || !roomId) {
      setState(
        toErrorState(
          !host
            ? "PartyKit host is not configured."
            : "Editor room is not configured.",
          sessionId
        )
      )
      return undefined
    }

    let stopped = false
    let accepted = false
    const responseCache = new Map<string, BridgeResponse>()
    const inFlightResponses = new Map<string, Promise<BridgeResponse>>()
    const socket = new PartySocket({
      host,
      id: sessionId,
      party: "main",
      query: {
        clientName,
        protocolVersion,
        sessionId,
      },
      room: roomId,
    })

    const sendResponse = (response: BridgeResponse) => {
      if (stopped || !accepted || socket.readyState !== WebSocket.OPEN) return
      socket.send(
        JSON.stringify({
          response,
          type: "bridge.response",
        })
      )
    }

    const handleRequest = (request: {
      id: string
      method: string
      params?: unknown
    }) => {
      const cached = responseCache.get(request.id)
      if (cached) {
        sendResponse(cached)
        return
      }
      const inFlight = inFlightResponses.get(request.id)
      if (inFlight) {
        void inFlight.then(sendResponse)
        return
      }

      const execution = Promise.resolve()
        .then(() => handleAgentRequest(editor, request))
        .catch((error) =>
          createAgentBridgeErrorResponse(
            request.id,
            "HANDLER_FAILED",
            error instanceof Error ? error.message : String(error)
          )
        )
      inFlightResponses.set(request.id, execution)
      void execution.then((response) => {
        inFlightResponses.delete(request.id)
        responseCache.delete(request.id)
        responseCache.set(request.id, response)
        while (responseCache.size > MAX_CACHED_RESPONSES) {
          const oldest = responseCache.keys().next().value
          if (typeof oldest !== "string") break
          responseCache.delete(oldest)
        }
        sendResponse(response)
      })
    }

    socket.addEventListener("open", () => {
      if (stopped) return
      accepted = false
      setState({
        connectedAt: null,
        error: null,
        sessionId,
        status: "connecting",
      })
    })
    socket.addEventListener("message", (event) => {
      if (stopped || typeof event.data !== "string") return
      let payload: unknown
      try {
        payload = JSON.parse(event.data) as unknown
      } catch {
        setState(
          toErrorState("PartyKit returned invalid bridge JSON.", sessionId)
        )
        return
      }
      const parsed = LegacyBridgeServerMessageSchema.safeParse(payload)
      if (!parsed.success) {
        setState(
          toErrorState(
            "PartyKit returned an invalid bridge message.",
            sessionId
          )
        )
        return
      }

      if (parsed.data.type === "bridge.ready") {
        if (
          parsed.data.roomId !== roomId ||
          parsed.data.sessionId !== sessionId
        ) {
          socket.close(4002, "INVALID_READY")
          setState(
            toErrorState("PartyKit acknowledged the wrong room.", sessionId)
          )
          return
        }
        accepted = true
        setState({
          connectedAt: Date.now(),
          error: null,
          sessionId,
          status: "connected",
        })
        return
      }
      if (parsed.data.type === "bridge.replaced") {
        accepted = false
        socket.close(4000, "SESSION_REPLACED")
        setState({
          connectedAt: null,
          error: "Agent bridge session was replaced by a newer client.",
          sessionId,
          status: "replaced",
        })
        return
      }
      handleRequest(parsed.data.request)
    })
    socket.addEventListener("close", (event) => {
      if (stopped || event.code === 4000) return
      accepted = false
      setState({
        connectedAt: null,
        error: null,
        sessionId,
        status: "reconnecting",
      })
    })
    socket.addEventListener("error", () => {
      if (stopped) return
      accepted = false
      setState({
        connectedAt: null,
        error: "PartyKit connection failed. Retrying…",
        sessionId,
        status: "reconnecting",
      })
    })

    setState({
      connectedAt: null,
      error: null,
      sessionId,
      status: "connecting",
    })

    return () => {
      stopped = true
      accepted = false
      socket.close()
    }
  }, [
    editor,
    options.clientName,
    options.enabled,
    options.partykitHost,
    options.protocolVersion,
    options.roomId,
    sessionId,
  ])

  return state
}

function useUserPartyKitAgentBridge(
  editor: Editor,
  options: AgentBridgeOptions = {}
): AgentBridgeState {
  const leaseClientId = options.leaseCredential?.clientId
  const leaseToken = options.leaseCredential?.leaseToken
  const browserSessionId = useMemo(
    () => options.sessionId ?? createSessionId(),
    [options.sessionId]
  )
  const [state, setState] = useState<AgentBridgeState>({
    connectedAt: null,
    error: null,
    sessionId: browserSessionId,
    status: "disabled",
  })

  useEffect(() => {
    const enabled = options.enabled ?? true
    const host = options.partykitHost?.trim()
    const documentId = options.documentId?.trim()
    const credential =
      leaseClientId && leaseToken
        ? { clientId: leaseClientId, leaseToken }
        : null
    const clientName = options.clientName ?? "open-pencil-react"
    const title =
      options.title?.trim() || editor.state.documentName || "Untitled"

    if (!enabled) {
      setState({
        connectedAt: null,
        error: null,
        sessionId: browserSessionId,
        status: "disabled",
      })
      return undefined
    }
    if (!host || !documentId || !credential) {
      setState(
        toErrorState(
          !host
            ? "PartyKit host is not configured."
            : !documentId
              ? "Cloud document is not configured."
              : "An active writer lease is required.",
          browserSessionId
        )
      )
      return undefined
    }
    const activeCredential = credential
    const activeDocumentId = documentId
    const activeHost = host

    let stopped = false
    let accepted = false
    let socket: PartySocket | null = null
    let roomId: string | null = null
    let reauthorizeTimer: ReturnType<typeof setInterval> | null = null
    let presenceTimer: ReturnType<typeof setInterval> | null = null
    let lastInteractionAt = document.hasFocus() ? Date.now() : 0
    let lastPresenceSentAt = 0
    const responseCache = new Map<string, BridgeResponse>()
    const inFlightResponses = new Map<string, Promise<BridgeResponse>>()

    const presence = () => ({
      focused: document.hasFocus(),
      lastInteractionAt,
      title,
      type: "bridge.presence" as const,
      visible: document.visibilityState === "visible",
    })

    const sendPresence = (force = false) => {
      if (
        stopped ||
        !accepted ||
        !socket ||
        socket.readyState !== WebSocket.OPEN
      ) {
        return
      }
      const now = Date.now()
      if (!force && now - lastPresenceSentAt < 250) return
      lastPresenceSentAt = now
      socket.send(JSON.stringify(presence()))
    }

    const noteInteraction = () => {
      lastInteractionAt = Date.now()
      sendPresence()
    }

    const sendResponse = (response: BridgeResponse) => {
      if (
        stopped ||
        !accepted ||
        !socket ||
        socket.readyState !== WebSocket.OPEN
      ) {
        return
      }
      socket.send(JSON.stringify({ response, type: "bridge.response" }))
    }

    const handleRequest = (
      target: {
        browserSessionId: string
        clientId: string
        documentId: string
      },
      request: { id: string; method: string; params?: unknown }
    ) => {
      if (
        target.browserSessionId !== browserSessionId ||
        target.clientId !== activeCredential.clientId ||
        target.documentId !== activeDocumentId
      ) {
        return
      }
      const cached = responseCache.get(request.id)
      if (cached) {
        sendResponse(cached)
        return
      }
      const inFlight = inFlightResponses.get(request.id)
      if (inFlight) {
        void inFlight.then(sendResponse)
        return
      }

      const execution = Promise.resolve()
        .then(() => handleAgentRequest(editor, request))
        .catch((error) =>
          createAgentBridgeErrorResponse(
            request.id,
            "HANDLER_FAILED",
            error instanceof Error ? error.message : String(error)
          )
        )
      inFlightResponses.set(request.id, execution)
      void execution.then((response) => {
        inFlightResponses.delete(request.id)
        responseCache.delete(request.id)
        responseCache.set(request.id, response)
        while (responseCache.size > MAX_CACHED_RESPONSES) {
          const oldest = responseCache.keys().next().value
          if (typeof oldest !== "string") break
          responseCache.delete(oldest)
        }
        sendResponse(response)
      })
    }

    async function fetchTicket() {
      const response = await fetch("/api/agent-bridge/ticket", {
        body: JSON.stringify({
          browserSessionId,
          clientId: activeCredential.clientId,
          documentId: activeDocumentId,
          leaseToken: activeCredential.leaseToken,
        }),
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        method: "POST",
      })
      if (!response.ok) {
        throw new Error(
          response.status === 409
            ? "The editor lease is no longer active."
            : "Unable to authenticate the realtime editor bridge."
        )
      }
      return CreateAgentBridgeTicketResponseSchema.parse(await response.json())
    }

    async function authenticate() {
      try {
        const ticket = await fetchTicket()
        if (stopped) return
        if (roomId && roomId !== ticket.bridgeRoomId) {
          socket?.close(4002, "ROOM_CHANGED")
          throw new Error("The authenticated bridge room changed.")
        }
        roomId = ticket.bridgeRoomId
        if (!socket) {
          socket = new PartySocket({
            host: activeHost,
            id: browserSessionId,
            party: "main",
            query: {
              browserSessionId,
              clientName,
              protocolVersion: AGENT_BRIDGE_PROTOCOL_VERSION,
            },
            room: roomId,
          })
          bindSocket()
          return
        }
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(
            JSON.stringify({
              ticket: ticket.ticket,
              type: "bridge.authenticate",
            })
          )
        }
      } catch (error) {
        if (stopped) return
        setState(
          toErrorState(
            error instanceof Error ? error.message : String(error),
            browserSessionId
          )
        )
      }
    }

    function bindSocket() {
      if (!socket) return
      socket.addEventListener("open", () => {
        if (stopped) return
        accepted = false
        setState({
          connectedAt: null,
          error: null,
          sessionId: browserSessionId,
          status: "authenticating",
        })
        void fetchTicket()
          .then((ticket) => {
            if (stopped || !socket || socket.readyState !== WebSocket.OPEN) {
              return
            }
            socket.send(
              JSON.stringify({
                ticket: ticket.ticket,
                type: "bridge.authenticate",
              })
            )
          })
          .catch((error) => {
            if (!stopped) {
              setState(
                toErrorState(
                  error instanceof Error ? error.message : String(error),
                  browserSessionId
                )
              )
            }
          })
      })
      socket.addEventListener("message", (event) => {
        if (stopped || typeof event.data !== "string") return
        let payload: unknown
        try {
          payload = JSON.parse(event.data) as unknown
        } catch {
          setState(
            toErrorState(
              "PartyKit returned invalid bridge JSON.",
              browserSessionId
            )
          )
          return
        }
        const parsed = BridgeServerMessageSchema.safeParse(payload)
        if (!parsed.success) {
          setState(
            toErrorState(
              "PartyKit returned an invalid bridge message.",
              browserSessionId
            )
          )
          return
        }
        if (parsed.data.type === "bridge.ready") {
          if (
            parsed.data.bridgeRoomId !== roomId ||
            parsed.data.browserSessionId !== browserSessionId ||
            parsed.data.documentId !== activeDocumentId
          ) {
            socket?.close(4002, "INVALID_READY")
            setState(
              toErrorState(
                "PartyKit acknowledged the wrong editor.",
                browserSessionId
              )
            )
            return
          }
          accepted = true
          setState({
            connectedAt: Date.now(),
            error: null,
            sessionId: browserSessionId,
            status: "connected",
          })
          sendPresence(true)
          return
        }
        if (parsed.data.type === "bridge.replaced") {
          accepted = false
          socket?.close(4000, "DOCUMENT_SESSION_REPLACED")
          setState({
            connectedAt: null,
            error: "This document bridge was replaced by a newer writer.",
            sessionId: browserSessionId,
            status: "replaced",
          })
          return
        }
        handleRequest(parsed.data.target, parsed.data.request)
      })
      socket.addEventListener("close", (event) => {
        if (stopped || event.code === 4000) return
        accepted = false
        setState({
          connectedAt: null,
          error: null,
          sessionId: browserSessionId,
          status: "reconnecting",
        })
      })
      socket.addEventListener("error", () => {
        if (stopped) return
        accepted = false
        setState({
          connectedAt: null,
          error: "PartyKit connection failed. Retrying…",
          sessionId: browserSessionId,
          status: "reconnecting",
        })
      })
    }

    const onFocus = () => noteInteraction()
    const onBlur = () => sendPresence(true)
    const onVisibility = () => {
      if (document.visibilityState === "visible") lastInteractionAt = Date.now()
      sendPresence(true)
    }
    window.addEventListener("focus", onFocus)
    window.addEventListener("blur", onBlur)
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("pointerdown", noteInteraction, { passive: true })
    window.addEventListener("keydown", noteInteraction)
    presenceTimer = setInterval(() => sendPresence(true), 15_000)
    reauthorizeTimer = setInterval(() => void authenticate(), 4 * 60_000)
    setState({
      connectedAt: null,
      error: null,
      sessionId: browserSessionId,
      status: "authenticating",
    })
    void authenticate()

    return () => {
      stopped = true
      accepted = false
      if (presenceTimer) clearInterval(presenceTimer)
      if (reauthorizeTimer) clearInterval(reauthorizeTimer)
      window.removeEventListener("focus", onFocus)
      window.removeEventListener("blur", onBlur)
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pointerdown", noteInteraction)
      window.removeEventListener("keydown", noteInteraction)
      socket?.close()
    }
  }, [
    browserSessionId,
    editor,
    options.clientName,
    options.documentId,
    options.enabled,
    leaseClientId,
    leaseToken,
    options.partykitHost,
    options.title,
  ])

  return state
}

export function useAgentBridge(
  editor: Editor,
  options: AgentBridgeOptions = {}
): AgentBridgeState {
  const transport = options.transport ?? "postgres"
  const legacyState = useLegacyAgentBridge(editor, {
    ...options,
    enabled: (options.enabled ?? true) && transport === "postgres",
  })
  const legacyPartyKitState = useLegacyPartyKitAgentBridge(editor, {
    ...options,
    enabled:
      (options.enabled ?? true) &&
      transport === "partykit" &&
      (options.routingMode ?? "document") === "document",
  })
  const userPartyKitState = useUserPartyKitAgentBridge(editor, {
    ...options,
    enabled:
      (options.enabled ?? true) &&
      transport === "partykit" &&
      options.routingMode === "user",
  })

  if (transport !== "partykit") return legacyState
  return options.routingMode === "user"
    ? userPartyKitState
    : legacyPartyKitState
}
