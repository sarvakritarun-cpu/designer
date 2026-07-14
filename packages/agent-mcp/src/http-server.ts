#!/usr/bin/env node
import { randomUUID } from "node:crypto"
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http"
import { pathToFileURL } from "node:url"

import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js"

import { createBrowserBridgeServer } from "./bridge/browser-rpc"
import { BridgeSessionManager } from "./bridge/sessions"
import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
} from "./config/constants"
import { readAgentMcpConfig, type AgentMcpConfig } from "./config/env"
import { createAgentMcpServer } from "./server"

const MCP_PATH = "/mcp"
const HEALTH_PATH = "/health"
const MAX_REQUEST_BODY_BYTES = 1_048_576

type McpSession = {
  server: ReturnType<typeof createAgentMcpServer>
  transport: StreamableHTTPServerTransport
}

export type AgentMcpHttpServerOptions = {
  config?: AgentMcpConfig
}

export type AgentMcpHttpServer = {
  port: number
  start: () => Promise<void>
  stop: () => Promise<void>
}

function sendJson(response: ServerResponse, body: unknown, status = 200) {
  response.setHeader("content-type", "application/json; charset=utf-8")
  response.statusCode = status
  response.end(JSON.stringify(body))
}

function sendMcpError(
  response: ServerResponse,
  status: number,
  message: string
) {
  sendJson(
    response,
    {
      error: { code: -32_000, message },
      id: null,
      jsonrpc: "2.0",
    },
    status
  )
}

function readJsonBody(request: IncomingMessage) {
  return new Promise<unknown>((resolve, reject) => {
    let data = ""
    let size = 0

    request.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_REQUEST_BODY_BYTES) {
        reject(new Error("Request body exceeds 1 MiB."))
        request.destroy()
        return
      }
      data += chunk.toString()
    })
    request.on("end", () => {
      if (!data) {
        resolve(null)
        return
      }
      try {
        resolve(JSON.parse(data))
      } catch {
        reject(new Error("Request body must be valid JSON."))
      }
    })
    request.on("error", reject)
  })
}

function readSessionId(request: IncomingMessage) {
  const value = request.headers["mcp-session-id"]
  return Array.isArray(value) ? value[0] : value
}

export function createAgentMcpHttpServer(
  options: AgentMcpHttpServerOptions = {}
): AgentMcpHttpServer {
  const config = options.config ?? readAgentMcpConfig()
  const bridgeSessions = new BridgeSessionManager()
  const browserBridge = createBrowserBridgeServer({
    config,
    sessions: bridgeSessions,
  })
  const mcpSessions = new Map<string, McpSession>()
  let httpServer: Server | null = null

  async function handleMcpRequest(
    request: IncomingMessage,
    response: ServerResponse
  ) {
    const sessionId = readSessionId(request)
    const existing = sessionId ? mcpSessions.get(sessionId) : undefined

    if (request.method === "POST") {
      const body = await readJsonBody(request)
      if (existing) {
        await existing.transport.handleRequest(request, response, body)
        return
      }

      if (sessionId || !isInitializeRequest(body)) {
        sendMcpError(response, 400, "Invalid or missing MCP session ID.")
        return
      }

      let server: ReturnType<typeof createAgentMcpServer> | null = null
      let transport: StreamableHTTPServerTransport | null = null
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: randomUUID,
        onsessioninitialized: (initializedSessionId) => {
          if (server && transport) {
            mcpSessions.set(initializedSessionId, { server, transport })
          }
        },
      })
      server = createAgentMcpServer({ config, sessions: bridgeSessions })
      transport.onclose = () => {
        const closedSessionId = transport?.sessionId
        if (closedSessionId) {
          mcpSessions.delete(closedSessionId)
        }
      }

      try {
        await server.connect(transport)
        await transport.handleRequest(request, response, body)
      } catch (error) {
        await server.close().catch(() => undefined)
        throw error
      }
      return
    }

    if (request.method === "GET" || request.method === "DELETE") {
      if (!existing) {
        sendMcpError(response, 400, "Invalid or missing MCP session ID.")
        return
      }
      await existing.transport.handleRequest(request, response)
      return
    }

    response.setHeader("allow", "GET, POST, DELETE")
    sendMcpError(response, 405, "Method not allowed.")
  }

  async function routeRequest(
    request: IncomingMessage,
    response: ServerResponse
  ) {
    if (!request.url) {
      sendJson(response, { error: "Bad request" }, 400)
      return
    }

    const url = new URL(request.url, "http://127.0.0.1")
    if (url.pathname === HEALTH_PATH) {
      if (request.method !== "GET") {
        response.setHeader("allow", "GET")
        sendJson(response, { error: "Method not allowed" }, 405)
        return
      }
      sendJson(response, {
        bridge: bridgeSessions.getSummary(),
        ok: true,
        protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
        serverName: AGENT_MCP_SERVER_NAME,
      })
      return
    }

    if (url.pathname === MCP_PATH) {
      try {
        await handleMcpRequest(request, response)
      } catch (error) {
        console.error("MCP HTTP request failed", error)
        if (!response.headersSent) {
          sendMcpError(response, 500, "Internal MCP server error.")
        } else if (!response.writableEnded) {
          response.end()
        }
      }
      return
    }

    if (url.pathname.startsWith("/agent-bridge/")) {
      await browserBridge.handleRequest(request, response)
      return
    }

    sendJson(response, { error: "Not found" }, 404)
  }

  return {
    get port() {
      const address = httpServer?.listening ? httpServer.address() : null
      return typeof address === "object" && address
        ? address.port
        : config.bridgePort
    },
    async start() {
      if (httpServer) {
        return
      }

      await browserBridge.start({ listen: false })
      httpServer = createServer((request, response) => {
        void routeRequest(request, response)
      })
      await new Promise<void>((resolve, reject) => {
        if (!httpServer) {
          reject(new Error("HTTP server was not created."))
          return
        }
        httpServer.once("error", reject)
        httpServer.once("listening", resolve)
        httpServer.listen(config.bridgePort, config.bridgeHost)
      }).catch(async (error) => {
        httpServer = null
        await browserBridge.stop()
        throw error
      })
    },
    async stop() {
      const current = httpServer
      httpServer = null
      await Promise.allSettled(
        [...mcpSessions.values()].map(({ server }) => server.close())
      )
      mcpSessions.clear()
      await browserBridge.stop()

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

export async function startAgentMcpHttpServer() {
  const config = readAgentMcpConfig()
  const service = createAgentMcpHttpServer({ config })
  await service.start()
  console.log(
    `${AGENT_MCP_SERVER_NAME} HTTP server listening on ${config.bridgeHost}:${service.port}`
  )

  const stop = async () => {
    await service.stop()
  }
  process.once("SIGINT", () => {
    void stop().finally(() => process.exit(0))
  })
  process.once("SIGTERM", () => {
    void stop().finally(() => process.exit(0))
  })

  return service
}

const entryPath = process.argv[1]
if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
  startAgentMcpHttpServer().catch((error: unknown) => {
    const message = error instanceof Error ? error.stack : String(error)
    console.error(`${AGENT_MCP_SERVER_NAME} HTTP server failed to start`)
    console.error(message)
    process.exit(1)
  })
}
