export type AgentBridgeRequest = {
  id: string
  method: string
  params?: unknown
}

export type AgentBridgeSuccessResponse = {
  id: string
  ok: true
  result: unknown
}

export type AgentBridgeErrorResponse = {
  error: {
    code: string
    message: string
  }
  id: string
  ok: false
}

export type AgentBridgeResponse =
  AgentBridgeSuccessResponse | AgentBridgeErrorResponse

export type AgentBridgeAuthenticateResult = {
  heartbeatIntervalMs: number
  sessionId: string
}

export function isAgentBridgeResponse(
  value: unknown
): value is AgentBridgeResponse {
  if (!value || typeof value !== "object") {
    return false
  }

  const response = value as Partial<AgentBridgeResponse>
  return typeof response.id === "string" && typeof response.ok === "boolean"
}

export function isAgentBridgeRequest(
  value: unknown
): value is AgentBridgeRequest {
  if (!value || typeof value !== "object") {
    return false
  }

  const request = value as Partial<AgentBridgeRequest>
  return typeof request.id === "string" && typeof request.method === "string"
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
  return { id, ok: true, result }
}

export function createAgentBridgeErrorResponse(
  id: string,
  code: string,
  message: string
): AgentBridgeErrorResponse {
  return { error: { code, message }, id, ok: false }
}
