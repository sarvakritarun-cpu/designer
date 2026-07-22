import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
} from "@workspace/agent-mcp"

import { getActiveBridgeSummary } from "@/agent/server/postgres-bridge"

export const runtime = "nodejs"

export async function GET() {
  const bridge = await getActiveBridgeSummary()
  return Response.json(
    {
      bridge,
      ok: true,
      protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
      serverName: AGENT_MCP_SERVER_NAME,
    },
    { headers: { "cache-control": "no-store" } }
  )
}
