import { z } from "zod"
import { ActiveEditorResolutionSchema } from "@workspace/agent-contracts"

export {
  BridgeErrorResponseSchema,
  BridgeErrorSchema,
  BridgeRequestSchema,
  BridgeResponseSchema,
  BridgeSuccessResponseSchema,
  createBridgeErrorResponse,
  createBridgeSuccessResponse,
  type BridgeError,
  type BridgeErrorResponse,
  type BridgeRequest,
  type BridgeResponse,
  type BridgeSuccessResponse,
} from "@workspace/agent-contracts"

import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
  DEFAULT_BRIDGE_HOST,
  DEFAULT_BRIDGE_PORT,
  DEFAULT_REQUEST_TIMEOUT_MS,
} from "../config/constants"

export const BridgeMethodSchema = z.string().min(1)

export const ServerInfoSchema = z
  .object({
    activeSessionId: z.string().min(1).nullable(),
    bridgeAuthConfigured: z.boolean(),
    bridgeConnected: z.boolean(),
    bridgeConnectedAt: z.number().int().positive().nullable(),
    bridgeHost: z.string().min(1),
    bridgeLastSeenAt: z.number().int().positive().nullable(),
    bridgePort: z.number().int().positive(),
    bridgeRoomId: z.string().uuid().nullable(),
    bridgeRouting: z
      .enum(["document-room", "authenticated-active-editor"])
      .default("document-room"),
    bridgeTransport: z.enum(["partykit", "postgres"]),
    activeDocument: ActiveEditorResolutionSchema.pick({
      selectionSource: true,
    })
      .extend({
        documentId: z.string().uuid(),
        title: z.string().min(1),
      })
      .nullable()
      .default(null),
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
  bridgeRoomId: null,
  bridgeRouting: "document-room",
  bridgeTransport: "postgres",
  activeDocument: null,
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
export type ServerInfo = z.infer<typeof ServerInfoSchema>
export type BridgeAuthenticateParams = z.infer<
  typeof BridgeAuthenticateParamsSchema
>
export type BridgeAuthenticateResult = z.infer<
  typeof BridgeAuthenticateResultSchema
>
export type BridgeHeartbeatParams = z.infer<typeof BridgeHeartbeatParamsSchema>
