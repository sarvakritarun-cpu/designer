#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"

import { createBrowserBridgeServer } from "./bridge/browser-rpc"
import { BridgeSessionManager } from "./bridge/sessions"
import { AGENT_MCP_SERVER_NAME } from "./config/constants"
import { readAgentMcpConfig } from "./config/env"
import { createAgentMcpServer } from "./server"

export async function connectAgentMcpStdio() {
  const config = readAgentMcpConfig()
  const sessions = new BridgeSessionManager()
  const bridge = createBrowserBridgeServer({ config, sessions })
  let bridgeStarted = false

  try {
    await bridge.start()
    bridgeStarted = true
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(
      `${AGENT_MCP_SERVER_NAME} bridge unavailable on ws://${config.bridgeHost}:${config.bridgePort}: ${message}`
    )
  }

  const server = createAgentMcpServer({ config, sessions })
  const transport = new StdioServerTransport()
  await server.connect(transport)
  const bridgeStatus = bridgeStarted
    ? `with bridge ws://${config.bridgeHost}:${config.bridgePort}`
    : "without browser bridge"
  console.error(`${AGENT_MCP_SERVER_NAME} running on stdio ${bridgeStatus}`)

  const stop = async () => {
    if (bridgeStarted) {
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
