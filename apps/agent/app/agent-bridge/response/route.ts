import {
  BridgeResponseSchema,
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
import { completeBridgeRequest } from "@/agent/server/postgres-bridge"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const auth = await requireAuthenticatedRequest(request)
  if (isAuthResponse(auth)) return withBridgeHeaders(request, auth)

  try {
    const response = BridgeResponseSchema.parse(await readBridgeJson(request))
    await completeBridgeRequest(response, auth.user.id)
    console.info(
      JSON.stringify({
        event: "bridge.response.accepted",
        requestId: response.id,
        resultClass: response.ok ? "success" : "error",
      })
    )
    return bridgeJson(
      request,
      createBridgeSuccessResponse("agent-bridge-response", { ok: true })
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
