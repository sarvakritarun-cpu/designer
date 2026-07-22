import {
  BridgeRequestSchema,
  createBridgeErrorResponse,
} from "@workspace/agent-mcp/protocol"

import {
  BridgeRouteError,
  bridgeJson,
  bridgeOptions,
  readBridgeJson,
} from "@/agent/server/bridge-route"
import { PostgresBridgeCoordinator } from "@/agent/server/postgres-bridge"

export const maxDuration = 30
export const runtime = "nodejs"

export async function POST(request: Request) {
  try {
    const message = BridgeRequestSchema.parse(await readBridgeJson(request))
    const response = await new PostgresBridgeCoordinator().sendToActive(message)
    return bridgeJson(
      request,
      response ??
        createBridgeErrorResponse(
          message.id,
          "BRIDGE_DISCONNECTED",
          "No active editor bridge session is connected."
        ),
      response?.ok === false && response.error.code === "BRIDGE_DISCONNECTED"
        ? 503
        : 200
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
