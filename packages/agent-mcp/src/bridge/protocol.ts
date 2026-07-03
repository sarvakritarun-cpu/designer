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
    bridgeConnected: z.boolean(),
    bridgeHost: z.string().min(1),
    bridgePort: z.number().int().positive(),
    protocolVersion: z.string().min(1),
    requestTimeoutMs: z.number().int().positive(),
    serverName: z.string().min(1),
  })
  .strict()

export const DefaultServerInfo = {
  bridgeConnected: false,
  bridgeHost: DEFAULT_BRIDGE_HOST,
  bridgePort: DEFAULT_BRIDGE_PORT,
  protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
  requestTimeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
  serverName: AGENT_MCP_SERVER_NAME,
} satisfies ServerInfo

export type BridgeMethod = z.infer<typeof BridgeMethodSchema>
export type BridgeRequest = z.infer<typeof BridgeRequestSchema>
export type BridgeError = z.infer<typeof BridgeErrorSchema>
export type BridgeSuccessResponse = z.infer<typeof BridgeSuccessResponseSchema>
export type BridgeErrorResponse = z.infer<typeof BridgeErrorResponseSchema>
export type BridgeResponse = z.infer<typeof BridgeResponseSchema>
export type ServerInfo = z.infer<typeof ServerInfoSchema>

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
