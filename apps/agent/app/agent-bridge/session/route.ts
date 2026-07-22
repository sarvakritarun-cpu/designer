import { bridgeJson, bridgeOptions } from "@/agent/server/bridge-route"
import { getActiveBridgeSummary } from "@/agent/server/postgres-bridge"

export const runtime = "nodejs"

export async function GET(request: Request) {
  const summary = await getActiveBridgeSummary()
  return bridgeJson(request, {
    activeSessionId: summary.sessionId,
    connectedAt: summary.connectedAt,
    lastSeenAt: summary.lastSeenAt,
    state: summary.state,
  })
}

export const OPTIONS = bridgeOptions
