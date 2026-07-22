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
  withBridgeHeaders,
} from "@/agent/server/bridge-route"
import { touchBridgeSession } from "@/agent/server/postgres-bridge"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const auth = await requireAuthenticatedRequest(request)
  if (isAuthResponse(auth)) return withBridgeHeaders(request, auth)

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
    if (!(await touchBridgeSession(params.sessionId, auth.user.id))) {
      return bridgeJson(
        request,
        createBridgeErrorResponse(
          message.id,
          "PERMISSION_DENIED",
          "Bridge session is not active"
        )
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
