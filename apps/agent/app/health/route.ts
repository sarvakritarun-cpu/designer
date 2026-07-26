import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
} from "@workspace/agent-mcp"

import { getActiveBridgeSummary } from "@/agent/server/postgres-bridge"

export const runtime = "nodejs"

export async function GET() {
  const transport =
    process.env.NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT === "partykit"
      ? "partykit"
      : "postgres"
  const bridge =
    transport === "postgres"
      ? await getActiveBridgeSummary()
      : {
          connectedAt: null,
          lastSeenAt: null,
          sessionId: null,
          state:
            process.env.AGENT_BRIDGE_ROUTING_MODE === "user"
              ? "user-scoped"
              : "room-scoped",
        }
  return Response.json(
    {
      bridge,
      bridgeTransport: transport,
      bridgeRouting:
        process.env.AGENT_BRIDGE_ROUTING_MODE === "user"
          ? "authenticated-active-editor"
          : "document-room",
      mcpAuthMode: process.env.MCP_AUTH_MODE === "oauth" ? "oauth" : "legacy",
      ok: true,
      protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
      serverName: AGENT_MCP_SERVER_NAME,
    },
    { headers: { "cache-control": "no-store" } }
  )
}
