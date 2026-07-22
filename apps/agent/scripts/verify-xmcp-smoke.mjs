import { createRequire } from "node:module"

import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js"

const require = createRequire(import.meta.url)
const { xmcpHandler } = require("../.xmcp/adapter/index.js")
const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: xmcpHandler })
const client = new Client({ name: "xmcp-build-smoke", version: "1.0.0" })

try {
  const transport = new StreamableHTTPClientTransport(
    new URL(`http://127.0.0.1:${server.port}/mcp`)
  )
  await client.connect(transport)
  const listed = await client.listTools()
  if (listed.tools.length !== 37) {
    throw new Error(`Expected 37 MCP tools, found ${listed.tools.length}.`)
  }

  const ping = await client.callTool({ arguments: {}, name: "ping" })
  if (ping.structuredContent?.ok !== true) {
    throw new Error("xMCP ping tool did not return an ok result.")
  }
  await client.ping()
  console.log("Verified xMCP initialize, list, call, ping, and disconnect.")
} finally {
  await client.close()
  server.stop(true)
}
