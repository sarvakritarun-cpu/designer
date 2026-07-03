/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react"

import type { Editor } from "@open-pencil/core/editor"

import {
  isAgentBridgeResponse,
  isAuthenticateResult,
  type AgentBridgeRequest,
} from "./protocol"

export type AgentBridgeStatus =
  | "disabled"
  | "connecting"
  | "authenticating"
  | "connected"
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
  protocolVersion?: string
  reconnect?: boolean
  sessionId?: string
  url?: string | null
  webSocketFactory?: (url: string) => WebSocket
}

const DEFAULT_PROTOCOL_VERSION = "0.1.0"
const DEFAULT_RECONNECT_DELAYS = [250, 500, 1_000, 2_000, 5_000] as const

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

function defaultWebSocketFactory(url: string) {
  return new WebSocket(url)
}

export function useAgentBridge(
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
    const url = options.url
    const clientName = options.clientName ?? "open-pencil-react"
    const protocolVersion = options.protocolVersion ?? DEFAULT_PROTOCOL_VERSION
    const webSocketFactory = options.webSocketFactory ?? defaultWebSocketFactory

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

    const bridgeUrl = url
    let stopped = false
    let socket: WebSocket | null = null
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null
    let reconnectAttempt = 0
    let authRequestId: string | null = null
    let shouldReconnect = true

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

    function send(request: AgentBridgeRequest) {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(request))
      }
    }

    function startHeartbeat(intervalMs: number) {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer)
      }
      heartbeatTimer = setInterval(() => {
        send(
          createRequest("bridge.heartbeat", {
            sessionId,
          })
        )
      }, intervalMs)
    }

    function scheduleReconnect() {
      if (stopped || !reconnect || !shouldReconnect) {
        return
      }

      const delay =
        DEFAULT_RECONNECT_DELAYS[
          Math.min(reconnectAttempt, DEFAULT_RECONNECT_DELAYS.length - 1)
        ]
      reconnectAttempt += 1
      reconnectTimer = setTimeout(connect, delay)
    }

    function connect() {
      if (stopped) {
        return
      }

      setState({
        connectedAt: null,
        error: null,
        sessionId,
        status: "connecting",
      })

      socket = webSocketFactory(bridgeUrl)

      socket.addEventListener("open", () => {
        if (stopped) {
          return
        }

        setState({
          connectedAt: null,
          error: null,
          sessionId,
          status: "authenticating",
        })

        const request = createRequest("bridge.authenticate", {
          clientName,
          protocolVersion,
          sessionId,
        })
        authRequestId = request.id
        send(request)
      })

      socket.addEventListener("message", (event) => {
        if (stopped) {
          return
        }

        let parsed: unknown
        try {
          parsed = JSON.parse(String(event.data))
        } catch {
          shouldReconnect = false
          setState({
            connectedAt: null,
            error: "Agent bridge returned malformed JSON.",
            sessionId,
            status: "error",
          })
          socket?.close()
          return
        }

        if (!isAgentBridgeResponse(parsed)) {
          shouldReconnect = false
          setState({
            connectedAt: null,
            error: "Agent bridge returned an invalid response.",
            sessionId,
            status: "error",
          })
          socket?.close()
          return
        }

        if (parsed.id !== authRequestId) {
          return
        }

        if (!parsed.ok) {
          shouldReconnect = false
          setState({
            connectedAt: null,
            error: parsed.error.message,
            sessionId,
            status: "error",
          })
          socket?.close()
          return
        }

        if (!isAuthenticateResult(parsed.result)) {
          shouldReconnect = false
          setState({
            connectedAt: null,
            error: "Agent bridge returned an invalid auth result.",
            sessionId,
            status: "error",
          })
          socket?.close()
          return
        }

        reconnectAttempt = 0
        setState({
          connectedAt: Date.now(),
          error: null,
          sessionId,
          status: "connected",
        })
        startHeartbeat(parsed.result.heartbeatIntervalMs)
      })

      socket.addEventListener("close", () => {
        if (stopped) {
          return
        }

        if (heartbeatTimer) {
          clearInterval(heartbeatTimer)
          heartbeatTimer = null
        }

        setState((current) => ({
          connectedAt: null,
          error: current.status === "error" ? current.error : null,
          sessionId,
          status: current.status === "error" ? "error" : "disconnected",
        }))
        scheduleReconnect()
      })

      socket.addEventListener("error", () => {
        if (stopped) {
          return
        }

        setState({
          connectedAt: null,
          error: "Agent bridge WebSocket error.",
          sessionId,
          status: "error",
        })
      })
    }

    connect()

    return () => {
      stopped = true
      clearTimers()
      socket?.close()
      socket = null
    }
  }, [
    editor,
    options.clientName,
    options.enabled,
    options.protocolVersion,
    options.reconnect,
    options.url,
    options.webSocketFactory,
    sessionId,
  ])

  return state.sessionId === sessionId ? state : { ...state, sessionId }
}
