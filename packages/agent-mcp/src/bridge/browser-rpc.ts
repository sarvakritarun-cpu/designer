import type { IncomingMessage, Server, ServerResponse } from "node:http"
import { createServer } from "node:http"

import { URL } from "node:url"

import type { AgentMcpConfig } from "../config/env"
import { BridgeErrorCode } from "./errors"
import {
  BridgeAuthenticateParamsSchema,
  BridgeHeartbeatParamsSchema,
  BridgeRequestSchema,
  BridgeResponseSchema,
  createBridgeErrorResponse,
  createBridgeSuccessResponse,
  type BridgeRequest,
  type BridgeResponse,
} from "./protocol"
import { BridgeSessionManager, type BridgeSessionClose } from "./sessions"

export type BrowserRpcSender = (
  request: BridgeRequest
) => Promise<BridgeResponse>

export type BrowserBridgeServerOptions = {
  config: AgentMcpConfig
  sessions: BridgeSessionManager
}

export type BrowserBridgeServer = {
  handleRequest: (
    request: IncomingMessage,
    response: ServerResponse
  ) => Promise<void>
  port: number
  sessions: BridgeSessionManager
  start: (options?: { listen?: boolean }) => Promise<void>
  stop: () => Promise<void>
}

type PendingBridgeRequest = {
  reject: (error: Error) => void
  resolve: (response: BridgeResponse) => void
  timer: ReturnType<typeof setTimeout>
}

type BrowserStream = {
  response: ServerResponse
}

const BRIDGE_PATH_AUTH = "/agent-bridge/auth"
const BRIDGE_PATH_HEARTBEAT = "/agent-bridge/heartbeat"
const BRIDGE_PATH_REQUEST = "/agent-bridge/request"
const BRIDGE_PATH_RESPONSE = "/agent-bridge/response"
const BRIDGE_PATH_SESSION = "/agent-bridge/session"
const BRIDGE_PATH_STREAM = "/agent-bridge/stream"

function readJsonBody(request: IncomingMessage) {
  return new Promise<unknown>((resolve, reject) => {
    let data = ""

    request.on("data", (chunk) => {
      data += chunk.toString()
    })
    request.on("end", () => {
      if (!data) {
        resolve(null)
        return
      }
      try {
        resolve(JSON.parse(data))
      } catch (error) {
        reject(error)
      }
    })
    request.on("error", reject)
  })
}

function setCorsHeaders(response: ServerResponse) {
  response.setHeader("access-control-allow-origin", "*")
  response.setHeader("access-control-allow-methods", "GET, POST, OPTIONS")
  response.setHeader("access-control-allow-headers", "content-type")
}

function sendJson(response: ServerResponse, body: unknown, status = 200) {
  response.setHeader("content-type", "application/json; charset=utf-8")
  response.statusCode = status
  response.end(JSON.stringify(body))
}

function sendStreamEvent(
  response: ServerResponse,
  event: string,
  payload: unknown
) {
  response.write(`event: ${event}\n`)
  response.write(`data: ${JSON.stringify(payload)}\n\n`)
}

function toSummaryPayload(summary: {
  connectedAt: number | null
  lastSeenAt: number | null
  sessionId: string | null
  state: "connected" | "disconnected"
}) {
  return {
    activeSessionId: summary.sessionId,
    connectedAt: summary.connectedAt,
    lastSeenAt: summary.lastSeenAt,
    state: summary.state,
  }
}

function createInvalidRequest(id: string, reason: string) {
  return createBridgeErrorResponse(id, BridgeErrorCode.InvalidRequest, reason)
}

function createPermissionError(id: string) {
  return createBridgeErrorResponse(
    id,
    BridgeErrorCode.PermissionDenied,
    "Bridge session is not active"
  )
}

export function createBrowserBridgeServer({
  config,
  sessions,
}: BrowserBridgeServerOptions): BrowserBridgeServer {
  let server: Server | null = null
  let started = false
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null
  const pendingRequests = new Map<string, PendingBridgeRequest>()
  const streams = new Map<string, BrowserStream>()

  function clearPending(error: Error) {
    for (const request of pendingRequests.values()) {
      clearTimeout(request.timer)
      request.reject(error)
    }
    pendingRequests.clear()
  }

  function closeStream(sessionId: string, reason?: string) {
    const stream = streams.get(sessionId)
    if (!stream) {
      return
    }

    if (reason === "SESSION_REPLACED") {
      sendStreamEvent(stream.response, "session-replaced", {
        reason,
        sessionId,
      })
    }

    stream.response.end()
    streams.delete(sessionId)
    clearPending(new Error(reason ?? "Bridge stream closed"))
  }

  async function sendRequestToBrowser(
    request: BridgeRequest
  ): Promise<BridgeResponse> {
    const summary = sessions.getSummary()
    if (summary.state !== "connected" || !summary.sessionId) {
      throw new Error("Bridge session is not active")
    }

    const stream = streams.get(summary.sessionId)
    if (!stream) {
      throw new Error("Bridge stream is not connected")
    }

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingRequests.delete(request.id)
        reject(new Error("Bridge request timed out"))
      }, config.requestTimeoutMs)
      timer.unref()

      pendingRequests.set(request.id, { resolve, reject, timer })

      sendStreamEvent(stream.response, "request", request)
    })
  }

  function parseBridgeRequest(payload: unknown) {
    const parsed = BridgeRequestSchema.safeParse(payload)
    if (!parsed.success) {
      throw new Error(
        parsed.error.issues.map((issue) => issue.message).join(", ")
      )
    }
    return parsed.data
  }

  async function handleAuth(
    request: IncomingMessage,
    response: ServerResponse
  ) {
    try {
      const parsed = parseBridgeRequest(await readJsonBody(request))
      if (parsed.method !== "bridge.authenticate") {
        sendJson(
          response,
          createBridgeErrorResponse(
            parsed.id,
            BridgeErrorCode.MethodNotFound,
            `Unsupported bridge method: ${parsed.method}`
          )
        )
        return
      }

      const params = BridgeAuthenticateParamsSchema.parse(parsed.params)
      sessions.activate(
        params.sessionId,
        (code, reason) => {
          if (code === 4000 || reason === "SESSION_REPLACED") {
            closeStream(params.sessionId, reason)
          } else {
            closeStream(params.sessionId)
          }
        },
        sendRequestToBrowser
      )

      sendJson(
        response,
        createBridgeSuccessResponse(parsed.id, {
          heartbeatIntervalMs: config.heartbeatIntervalMs,
          sessionId: params.sessionId,
        })
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid payload"
      sendJson(response, createInvalidRequest("unknown", message), 400)
    }
  }

  function handleSession(response: ServerResponse) {
    sendJson(response, toSummaryPayload(sessions.getSummary()))
  }

  async function handleHeartbeat(
    request: IncomingMessage,
    response: ServerResponse
  ) {
    try {
      const parsed = parseBridgeRequest(await readJsonBody(request))
      if (parsed.method !== "bridge.heartbeat") {
        sendJson(
          response,
          createBridgeErrorResponse(
            parsed.id,
            BridgeErrorCode.MethodNotFound,
            `Unsupported bridge method: ${parsed.method}`
          )
        )
        return
      }

      const params = BridgeHeartbeatParamsSchema.parse(parsed.params)
      if (!sessions.touch(params.sessionId)) {
        sendJson(response, createPermissionError(parsed.id))
        return
      }

      sendJson(response, createBridgeSuccessResponse(parsed.id, { ok: true }))
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid payload"
      sendJson(response, createInvalidRequest("unknown", message), 400)
    }
  }

  async function handleRequest(
    request: IncomingMessage,
    response: ServerResponse
  ) {
    try {
      const parsed = parseBridgeRequest(await readJsonBody(request))
      const bridgeResponse = await sessions.sendToActive(parsed)
      if (!bridgeResponse) {
        sendJson(
          response,
          createBridgeErrorResponse(
            parsed.id,
            BridgeErrorCode.BridgeDisconnected,
            "No active editor bridge session is connected."
          ),
          503
        )
        return
      }

      sendJson(response, bridgeResponse)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid payload"
      sendJson(
        response,
        createBridgeErrorResponse("unknown", BridgeErrorCode.Timeout, message),
        500
      )
    }
  }

  async function handleResponse(
    request: IncomingMessage,
    response: ServerResponse
  ) {
    try {
      const parsed = BridgeResponseSchema.safeParse(await readJsonBody(request))
      if (!parsed.success) {
        sendJson(
          response,
          createInvalidRequest(
            "unknown",
            parsed.error.issues.map((issue) => issue.message).join(", ")
          ),
          400
        )
        return
      }

      const pending = pendingRequests.get(parsed.data.id)
      if (pending) {
        pendingRequests.delete(parsed.data.id)
        clearTimeout(pending.timer)
        pending.resolve(parsed.data)
      }

      sendJson(
        response,
        createBridgeSuccessResponse("agent-bridge-response", { ok: true })
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid payload"
      sendJson(response, createInvalidRequest("unknown", message), 400)
    }
  }

  async function handleStream(
    request: IncomingMessage,
    response: ServerResponse
  ) {
    if (!request.url) {
      sendJson(
        response,
        createInvalidRequest("unknown", "Missing stream URL"),
        400
      )
      return
    }

    const url = new URL(request.url, "http://127.0.0.1")
    const sessionId = url.searchParams.get("sessionId")
    if (!sessionId) {
      sendJson(
        response,
        createInvalidRequest("unknown", "Missing sessionId query parameter"),
        400
      )
      return
    }

    if (sessions.getActiveSessionId() !== sessionId) {
      sendJson(response, createPermissionError("unknown"), 403)
      return
    }

    response.setHeader("content-type", "text/event-stream")
    response.setHeader("cache-control", "no-cache")
    response.setHeader("connection", "keep-alive")
    response.setHeader("x-accel-buffering", "no")
    response.flushHeaders()
    response.write(": connected\n\n")

    const closeByTransport: BridgeSessionClose = (_code, reason) => {
      closeStream(sessionId, reason)
    }
    streams.set(sessionId, { response })
    sessions.activate(sessionId, closeByTransport, sendRequestToBrowser)

    request.on("close", () => {
      if (streams.get(sessionId)?.response === response) {
        streams.delete(sessionId)
      }
      sessions.clear(sessionId, closeByTransport)
      clearPending(new Error("Bridge stream closed"))
    })
  }

  async function routeRequest(
    request: IncomingMessage,
    response: ServerResponse
  ) {
    setCorsHeaders(response)

    if (request.method === "OPTIONS") {
      response.statusCode = 204
      response.end()
      return
    }

    if (!request.url) {
      response.statusCode = 400
      response.end("Bad request")
      return
    }

    const url = new URL(request.url, "http://127.0.0.1")
    const pathname = url.pathname

    if (pathname === BRIDGE_PATH_SESSION) {
      if (request.method !== "GET") {
        response.statusCode = 405
        response.end("Method not allowed")
        return
      }
      handleSession(response)
      return
    }

    if (pathname === BRIDGE_PATH_STREAM) {
      if (request.method !== "GET") {
        response.statusCode = 405
        response.end("Method not allowed")
        return
      }
      await handleStream(request, response)
      return
    }

    if (request.method !== "POST") {
      response.statusCode = 405
      response.end("Method not allowed")
      return
    }

    if (pathname === BRIDGE_PATH_AUTH) {
      await handleAuth(request, response)
      return
    }

    if (pathname === BRIDGE_PATH_HEARTBEAT) {
      await handleHeartbeat(request, response)
      return
    }

    if (pathname === BRIDGE_PATH_REQUEST) {
      await handleRequest(request, response)
      return
    }

    if (pathname === BRIDGE_PATH_RESPONSE) {
      await handleResponse(request, response)
      return
    }

    response.statusCode = 404
    response.end("Not found")
  }

  return {
    handleRequest: routeRequest,
    get port() {
      const address = server?.listening ? server.address() : null
      return typeof address === "object" && address
        ? address.port
        : config.bridgePort
    },
    sessions,
    async start(options = {}) {
      if (started) {
        return
      }

      started = true
      if (options.listen ?? true) {
        server = createServer(routeRequest)
        await new Promise<void>((resolve, reject) => {
          if (!server) {
            reject(new Error("Bridge server was not created"))
            return
          }

          server.once("error", reject)
          server.once("listening", resolve)
          server.listen(config.bridgePort, config.bridgeHost)
        }).catch((error) => {
          server = null
          started = false
          throw error
        })
      }

      heartbeatTimer = setInterval(() => {
        if (sessions.expireStale(config.heartbeatIntervalMs * 2)) {
          const summary = sessions.getSummary()
          if (summary.sessionId) {
            closeStream(summary.sessionId, "HEARTBEAT_TIMEOUT")
          }
        }
      }, config.heartbeatIntervalMs)
      heartbeatTimer.unref()
    },
    async stop() {
      started = false
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer)
        heartbeatTimer = null
      }

      for (const sessionId of [...streams.keys()]) {
        closeStream(sessionId, "SERVER_SHUTDOWN")
      }

      const current = server
      server = null
      if (!current) {
        return
      }

      await new Promise<void>((resolve, reject) => {
        current.close((error) => {
          if (error) {
            reject(error)
            return
          }
          resolve()
        })
      })
    },
  }
}
