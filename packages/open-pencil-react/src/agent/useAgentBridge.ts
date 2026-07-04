/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react"

import type { Editor } from "@open-pencil/core/editor"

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
}

const DEFAULT_PROTOCOL_VERSION = "0.1.0"
const DEFAULT_RECONNECT_DELAYS = [250, 500, 1_000, 2_000, 5_000] as const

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

function isPromiseLike<T>(value: T | Promise<T>): value is Promise<T> {
  return (
    value != null &&
    typeof value === "object" &&
    "then" in value &&
    typeof value.then === "function"
  )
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

      try {
        const response = handleAgentRequest(editor, parsed)
        if (isPromiseLike(response)) {
          void response.then(sendResponse).catch((error) => {
            sendResponse(
              createAgentBridgeErrorResponse(
                parsed.id,
                "HANDLER_FAILED",
                error instanceof Error ? error.message : String(error)
              )
            )
          })
          return
        }

        sendResponse(response)
      } catch (error) {
        sendResponse(
          createAgentBridgeErrorResponse(
            parsed.id,
            "HANDLER_FAILED",
            error instanceof Error ? error.message : String(error)
          )
        )
      }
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
