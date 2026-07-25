import {
  BridgeRequestSchema,
  BridgeResponseSchema,
  createBridgeErrorResponse,
  createBridgeSuccessResponse,
  type BridgeErrorResponse,
  type BridgeRequest,
  type BridgeResponse,
  type BridgeSuccessResponse,
} from "@workspace/agent-contracts"

export type AgentBridgeRequest = BridgeRequest
export type AgentBridgeSuccessResponse = BridgeSuccessResponse
export type AgentBridgeErrorResponse = BridgeErrorResponse
export type AgentBridgeResponse = BridgeResponse

export type AgentBridgeAuthenticateResult = {
  heartbeatIntervalMs: number
  sessionId: string
}

export function isAgentBridgeResponse(
  value: unknown
): value is AgentBridgeResponse {
  return BridgeResponseSchema.safeParse(value).success
}

export function isAgentBridgeRequest(
  value: unknown
): value is AgentBridgeRequest {
  return BridgeRequestSchema.safeParse(value).success
}

export function isAuthenticateResult(
  value: unknown
): value is AgentBridgeAuthenticateResult {
  if (!value || typeof value !== "object") {
    return false
  }

  const result = value as Partial<AgentBridgeAuthenticateResult>
  return (
    typeof result.sessionId === "string" &&
    typeof result.heartbeatIntervalMs === "number"
  )
}

export function createAgentBridgeSuccessResponse(
  id: string,
  result: unknown
): AgentBridgeSuccessResponse {
  return createBridgeSuccessResponse(id, result)
}

export function createAgentBridgeErrorResponse(
  id: string,
  code: string,
  message: string
): AgentBridgeErrorResponse {
  return createBridgeErrorResponse(id, code, message)
}
