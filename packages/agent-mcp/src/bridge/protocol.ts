import { z } from "zod"

import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
  DEFAULT_BRIDGE_HOST,
  DEFAULT_BRIDGE_PORT,
  DEFAULT_REQUEST_TIMEOUT_MS,
} from "../config/constants"

export const BridgeMethodSchema = z.string().min(1)

export const BridgeRequestSchema = z
  .object({
    id: z.string().min(1),
    method: BridgeMethodSchema,
    params: z.unknown().optional(),
  })
  .strict()

export const BridgeErrorSchema = z
  .object({
    code: z.string().min(1),
    message: z.string().min(1),
  })
  .strict()

export const BridgeSuccessResponseSchema = z
  .object({
    id: z.string().min(1),
    ok: z.literal(true),
    result: z.unknown(),
  })
  .strict()

export const BridgeErrorResponseSchema = z
  .object({
    id: z.string().min(1),
    ok: z.literal(false),
    error: BridgeErrorSchema,
  })
  .strict()

export const BridgeResponseSchema = z.union([
  BridgeSuccessResponseSchema,
  BridgeErrorResponseSchema,
])

export const ServerInfoSchema = z
  .object({
    activeSessionId: z.string().min(1).nullable(),
    bridgeAuthConfigured: z.boolean(),
    bridgeConnected: z.boolean(),
    bridgeConnectedAt: z.number().int().positive().nullable(),
    bridgeHost: z.string().min(1),
    bridgeLastSeenAt: z.number().int().positive().nullable(),
    bridgePort: z.number().int().positive(),
    protocolVersion: z.string().min(1),
    requestTimeoutMs: z.number().int().positive(),
    serverName: z.string().min(1),
  })
  .strict()

export const DefaultServerInfo = {
  activeSessionId: null,
  bridgeAuthConfigured: false,
  bridgeConnected: false,
  bridgeConnectedAt: null,
  bridgeHost: DEFAULT_BRIDGE_HOST,
  bridgeLastSeenAt: null,
  bridgePort: DEFAULT_BRIDGE_PORT,
  protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
  requestTimeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
  serverName: AGENT_MCP_SERVER_NAME,
} satisfies ServerInfo

export const BridgeAuthenticateParamsSchema = z
  .object({
    clientName: z.string().min(1),
    protocolVersion: z.string().min(1),
    sessionId: z.string().min(1),
  })
  .strict()

export const BridgeAuthenticateResultSchema = z
  .object({
    heartbeatIntervalMs: z.number().int().positive(),
    sessionId: z.string().min(1),
  })
  .strict()

export const BridgeHeartbeatParamsSchema = z
  .object({
    sessionId: z.string().min(1),
  })
  .strict()

export type BridgeMethod = z.infer<typeof BridgeMethodSchema>
export type BridgeRequest = z.infer<typeof BridgeRequestSchema>
export type BridgeError = z.infer<typeof BridgeErrorSchema>
export type BridgeSuccessResponse = z.infer<typeof BridgeSuccessResponseSchema>
export type BridgeErrorResponse = z.infer<typeof BridgeErrorResponseSchema>
export type BridgeResponse = z.infer<typeof BridgeResponseSchema>
export type ServerInfo = z.infer<typeof ServerInfoSchema>
export type BridgeAuthenticateParams = z.infer<
  typeof BridgeAuthenticateParamsSchema
>
export type BridgeAuthenticateResult = z.infer<
  typeof BridgeAuthenticateResultSchema
>
export type BridgeHeartbeatParams = z.infer<typeof BridgeHeartbeatParamsSchema>

export function createBridgeErrorResponse(
  id: string,
  code: string,
  message: string
): BridgeErrorResponse {
  return { error: { code, message }, id, ok: false }
}

export function createBridgeSuccessResponse(
  id: string,
  result: unknown
): BridgeSuccessResponse {
  return { id, ok: true, result }
}
