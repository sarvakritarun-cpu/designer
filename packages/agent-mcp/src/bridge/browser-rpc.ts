import type { IncomingMessage } from "node:http"

import { WebSocketServer, type RawData, type WebSocket } from "ws"
import { ZodError } from "zod"

import { isLocalOrigin } from "../auth/origin"
import type { AgentMcpConfig } from "../config/env"
import { BridgeErrorCode } from "./errors"
import {
  BridgeAuthenticateParamsSchema,
  BridgeHeartbeatParamsSchema,
  BridgeRequestSchema,
  createBridgeErrorResponse,
  createBridgeSuccessResponse,
  type BridgeRequest,
  type BridgeResponse,
} from "./protocol"
import { BridgeSessionManager } from "./sessions"

export type BrowserRpcSender = (
  request: BridgeRequest
) => Promise<BridgeResponse>

export type BrowserBridgeServerOptions = {
  config: AgentMcpConfig
  sessions: BridgeSessionManager
}

export type BrowserBridgeServer = {
  port: number
  sessions: BridgeSessionManager
  start: () => Promise<void>
  stop: () => Promise<void>
}

function rawDataToString(data: RawData) {
  return Array.isArray(data)
    ? Buffer.concat(data).toString("utf8")
    : data.toString("utf8")
}

function sendResponse(socket: WebSocket, response: BridgeResponse) {
  socket.send(JSON.stringify(response))
}

function parseMessage(data: RawData) {
  try {
    return BridgeRequestSchema.parse(JSON.parse(rawDataToString(data)))
  } catch (error) {
    const message =
      error instanceof ZodError
        ? error.issues.map((issue) => issue.message).join("; ")
        : "Message must be valid JSON"
    return createBridgeErrorResponse(
      "unknown",
      BridgeErrorCode.InvalidRequest,
      message
    )
  }
}

function requestHasAllowedOrigin(request: IncomingMessage) {
  const origin = request.headers.origin
  return !origin || isLocalOrigin(origin)
}

export function createBrowserBridgeServer({
  config,
  sessions,
}: BrowserBridgeServerOptions): BrowserBridgeServer {
  let server: WebSocketServer | null = null
  let heartbeatTimer: NodeJS.Timeout | null = null

  function handleConnection(socket: WebSocket, request: IncomingMessage) {
    if (!requestHasAllowedOrigin(request)) {
      socket.close(1008, "NON_LOCAL_ORIGIN")
      return
    }

    let authenticatedSessionId: string | null = null

    socket.on("message", (data) => {
      const parsed = parseMessage(data)
      if ("ok" in parsed) {
        sendResponse(socket, parsed)
        return
      }

      if (parsed.method === "bridge.authenticate") {
        const params = BridgeAuthenticateParamsSchema.safeParse(parsed.params)
        if (!params.success) {
          sendResponse(
            socket,
            createBridgeErrorResponse(
              parsed.id,
              BridgeErrorCode.InvalidRequest,
              "Invalid bridge authentication payload"
            )
          )
          socket.close(1008, "INVALID_AUTH_PAYLOAD")
          return
        }

        authenticatedSessionId = params.data.sessionId
        sessions.activate(authenticatedSessionId, (code, reason) => {
          socket.close(code, reason)
        })
        sendResponse(
          socket,
          createBridgeSuccessResponse(parsed.id, {
            heartbeatIntervalMs: config.heartbeatIntervalMs,
            sessionId: authenticatedSessionId,
          })
        )
        return
      }

      if (parsed.method === "bridge.heartbeat") {
        const params = BridgeHeartbeatParamsSchema.safeParse(parsed.params)
        if (!params.success) {
          sendResponse(
            socket,
            createBridgeErrorResponse(
              parsed.id,
              BridgeErrorCode.InvalidRequest,
              "Invalid bridge heartbeat payload"
            )
          )
          return
        }

        if (
          !authenticatedSessionId ||
          params.data.sessionId !== authenticatedSessionId ||
          !sessions.touch(params.data.sessionId)
        ) {
          sendResponse(
            socket,
            createBridgeErrorResponse(
              parsed.id,
              BridgeErrorCode.PermissionDenied,
              "Bridge session is not active"
            )
          )
          return
        }

        sendResponse(
          socket,
          createBridgeSuccessResponse(parsed.id, { ok: true })
        )
        return
      }

      sendResponse(
        socket,
        createBridgeErrorResponse(
          parsed.id,
          BridgeErrorCode.MethodNotFound,
          `Unsupported bridge method: ${parsed.method}`
        )
      )
    })

    socket.on("close", () => {
      if (authenticatedSessionId) {
        sessions.clear(authenticatedSessionId)
      }
    })
  }

  return {
    get port() {
      const address = server?.address()
      return typeof address === "object" && address
        ? address.port
        : config.bridgePort
    },
    sessions,
    async start() {
      if (server) {
        return
      }

      server = new WebSocketServer({
        host: config.bridgeHost,
        port: config.bridgePort,
      })
      server.on("connection", handleConnection)

      await new Promise<void>((resolve, reject) => {
        const current = server
        if (!current) {
          reject(new Error("Bridge server was not created"))
          return
        }

        current.once("listening", resolve)
        current.once("error", reject)
      })

      heartbeatTimer = setInterval(() => {
        sessions.expireStale(config.heartbeatIntervalMs * 2)
      }, config.heartbeatIntervalMs)
      heartbeatTimer.unref()
    },
    async stop() {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer)
        heartbeatTimer = null
      }

      const current = server
      server = null
      if (!current) {
        return
      }

      for (const client of current.clients) {
        client.close(1001, "SERVER_STOPPING")
      }

      await new Promise<void>((resolve, reject) => {
        current.close((error) => {
          if (error) {
            reject(error)
          } else {
            resolve()
          }
        })
      })
    },
  }
}
