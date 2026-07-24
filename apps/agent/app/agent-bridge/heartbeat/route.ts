import {
  BridgeHeartbeatParamsSchema,
  BridgeRequestSchema,
  createBridgeErrorResponse,
  createBridgeSuccessResponse,
} from "@workspace/agent-mcp/protocol"

import {
  BridgeRouteError,
  bridgeJson,
  bridgeOptions,
  readBridgeJson,
} from "@/agent/server/bridge-route"
import { touchBridgeSession } from "@/agent/server/postgres-bridge"

export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const message = BridgeRequestSchema.parse(await readBridgeJson(request))
    if (message.method !== "bridge.heartbeat") {
      return bridgeJson(
        request,
        createBridgeErrorResponse(
          message.id,
          "METHOD_NOT_FOUND",
          `Unsupported bridge method: ${message.method}`
        )
      )
    }
    const params = BridgeHeartbeatParamsSchema.parse(message.params)
    if (!(await touchBridgeSession(params.sessionId))) {
      return bridgeJson(
        request,
        createBridgeErrorResponse(
          message.id,
          "BRIDGE_DISCONNECTED",
          "Bridge session is not active"
        ),
        503
      )
    }
    return bridgeJson(
      request,
      createBridgeSuccessResponse(message.id, { ok: true })
    )
  } catch (error) {
    const status = error instanceof BridgeRouteError ? error.status : 400
    const message = error instanceof Error ? error.message : "Invalid payload"
    return bridgeJson(
      request,
      createBridgeErrorResponse("unknown", "INVALID_REQUEST", message),
      status
    )
  }
}

export const OPTIONS = bridgeOptions
