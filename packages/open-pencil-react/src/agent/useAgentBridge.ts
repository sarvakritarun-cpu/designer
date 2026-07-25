/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react"

import type { Editor } from "@open-pencil/core/editor"
import {
  AGENT_BRIDGE_PROTOCOL_VERSION,
  BridgeServerMessageSchema,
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
  enabled?: boolean
  partykitHost?: string | null
  protocolVersion?: string
  reconnect?: boolean
  roomId?: string | null
  sessionId?: string
  transport?: "partykit" | "postgres"
  url?: string | null
}

const DEFAULT_PROTOCOL_VERSION = AGENT_BRIDGE_PROTOCOL_VERSION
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

function usePartyKitAgentBridge(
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
      const parsed = BridgeServerMessageSchema.safeParse(payload)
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

export function useAgentBridge(
  editor: Editor,
  options: AgentBridgeOptions = {}
): AgentBridgeState {
  const transport = options.transport ?? "postgres"
  const legacyState = useLegacyAgentBridge(editor, {
    ...options,
    enabled: (options.enabled ?? true) && transport === "postgres",
  })
  const partyKitState = usePartyKitAgentBridge(editor, {
    ...options,
    enabled: (options.enabled ?? true) && transport === "partykit",
  })

  return transport === "partykit" ? partyKitState : legacyState
}
