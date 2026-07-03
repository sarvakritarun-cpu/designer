#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"

import { AGENT_MCP_SERVER_NAME } from "./config/constants"
import { createBridgeHttpClient } from "./http"
import { readAgentMcpConfig } from "./config/env"
import { createBrowserBridgeServer } from "./bridge/browser-rpc"
import { HttpBridgeSessionManager } from "./bridge/http-session"
import { BridgeSessionManager } from "./bridge/sessions"
import { createAgentMcpServer } from "./server"

export async function connectAgentMcpStdio() {
  const config = readAgentMcpConfig()
  const bridgeTarget =
    config.bridgeUrl ?? `http://${config.bridgeHost}:${config.bridgePort}`
  const bridgeSessions = new BridgeSessionManager()
  let bridgeStarted = false
  let bridge: ReturnType<typeof createBrowserBridgeServer> | null = null

  if (!config.bridgeUrl) {
    const localBridge = createBrowserBridgeServer({
      config,
      sessions: bridgeSessions,
    })
    bridge = localBridge
    try {
      await bridge.start()
      bridgeStarted = true
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      console.error(
        `${AGENT_MCP_SERVER_NAME} bridge unavailable on ${bridgeTarget}: ${message}`
      )
    }
  }

  const bridgeMode = bridge
    ? `local at ${bridgeTarget}`
    : `remote at ${bridgeTarget}`

  const bridgeStatus = bridge
    ? bridgeStarted
      ? "started"
      : "unavailable"
    : "configured"

  const bridgeClient = createBridgeHttpClient(config)
  const sessions = new HttpBridgeSessionManager({
    client: bridgeClient,
    config,
  })
  await sessions.start()

  const server = createAgentMcpServer({
    config,
    sessions,
  })
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error(
    `${AGENT_MCP_SERVER_NAME} running on stdio with ${bridgeMode} ${bridgeStatus}`
  )

  const stop = async () => {
    sessions.stop()
    if (bridge) {
      await bridge.stop()
    }
    await server.close()
  }

  process.once("SIGINT", () => {
    void stop().finally(() => process.exit(0))
  })
  process.once("SIGTERM", () => {
    void stop().finally(() => process.exit(0))
  })

  return server
}

if (import.meta.url === `file://${process.argv[1]}`) {
  connectAgentMcpStdio().catch((error: unknown) => {
    const message = error instanceof Error ? error.stack : String(error)
    console.error(`${AGENT_MCP_SERVER_NAME} failed to start`)
    console.error(message)
    process.exit(1)
  })
}
