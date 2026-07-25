import { z } from "zod"

export const AGENT_BRIDGE_PROTOCOL_VERSION = "0.2.0"

export const BridgeErrorCode = {
  Busy: "BRIDGE_BUSY",
  BridgeDisconnected: "BRIDGE_DISCONNECTED",
  InvalidRequest: "INVALID_REQUEST",
  MethodNotFound: "METHOD_NOT_FOUND",
  PermissionDenied: "PERMISSION_DENIED",
  RoomRequired: "ROOM_REQUIRED",
  Timeout: "TIMEOUT",
} as const

export type BridgeErrorCode =
  (typeof BridgeErrorCode)[keyof typeof BridgeErrorCode]

export const BridgeRequestSchema = z
  .object({
    id: z.string().min(1).max(200),
    method: z.string().min(1).max(200),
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
    error: BridgeErrorSchema,
    id: z.string().min(1),
    ok: z.literal(false),
  })
  .strict()

export const BridgeResponseSchema = z.union([
  BridgeSuccessResponseSchema,
  BridgeErrorResponseSchema,
])

export const BridgeRoomIdSchema = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  )

export const BridgeSessionSummarySchema = z
  .object({
    connectedAt: z.number().int().positive().nullable(),
    lastSeenAt: z.number().int().positive().nullable(),
    sessionId: z.string().min(1).nullable(),
    state: z.enum(["connected", "disconnected"]),
  })
  .strict()

export const BridgeReadyMessageSchema = z
  .object({
    protocolVersion: z.literal(AGENT_BRIDGE_PROTOCOL_VERSION),
    roomId: BridgeRoomIdSchema,
    sessionId: z.string().min(1),
    type: z.literal("bridge.ready"),
  })
  .strict()

export const BridgeRequestMessageSchema = z
  .object({
    request: BridgeRequestSchema,
    type: z.literal("bridge.request"),
  })
  .strict()

export const BridgeReplacedMessageSchema = z
  .object({
    reason: z.literal("SESSION_REPLACED"),
    type: z.literal("bridge.replaced"),
  })
  .strict()

export const BridgeServerMessageSchema = z.discriminatedUnion("type", [
  BridgeReadyMessageSchema,
  BridgeRequestMessageSchema,
  BridgeReplacedMessageSchema,
])

export const BridgeResponseMessageSchema = z
  .object({
    response: BridgeResponseSchema,
    type: z.literal("bridge.response"),
  })
  .strict()

export const BridgeClientMessageSchema = z.discriminatedUnion("type", [
  BridgeResponseMessageSchema,
])

export type BridgeRequest = z.infer<typeof BridgeRequestSchema>
export type BridgeError = z.infer<typeof BridgeErrorSchema>
export type BridgeResponse = z.infer<typeof BridgeResponseSchema>
export type BridgeSuccessResponse = z.infer<typeof BridgeSuccessResponseSchema>
export type BridgeErrorResponse = z.infer<typeof BridgeErrorResponseSchema>
export type BridgeRoomId = z.infer<typeof BridgeRoomIdSchema>
export type BridgeSessionSummary = z.infer<typeof BridgeSessionSummarySchema>
export type BridgeServerMessage = z.infer<typeof BridgeServerMessageSchema>
export type BridgeClientMessage = z.infer<typeof BridgeClientMessageSchema>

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

export const ASSET_ID_PREFIX = "ast_"
export const DESIGNER_ASSET_FILENAME_PREFIX = "designer-asset__"

export const AssetIdSchema = z
  .string()
  .regex(
    /^ast_[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  )
  .brand<"AssetId">()

export type AssetId = z.infer<typeof AssetIdSchema>

export const DesignerAssetSourceSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("upload") }),
  z.object({
    type: z.literal("pexels"),
    pageUrl: z.url().startsWith("https://"),
    photographer: z.string().min(1).max(200),
    photographerUrl: z.url().startsWith("https://"),
    photoId: z.number().int().positive(),
  }),
])

export const DesignerAssetRefSchema = z.object({
  assetId: AssetIdSchema,
  byteLength: z
    .number()
    .int()
    .positive()
    .max(4 * 1024 * 1024),
  contentType: z.literal("image/webp"),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  height: z.number().int().positive().max(4096),
  name: z.string().min(1).max(240),
  source: DesignerAssetSourceSchema,
  width: z.number().int().positive().max(4096),
})

export type DesignerAssetRef = z.infer<typeof DesignerAssetRefSchema>

export const DesignerVectorAssetSourceSchema = z.object({
  model: z.literal("recraftv4_1_pro_vector"),
  promptHash: z.string().regex(/^[0-9a-f]{64}$/),
  seed: z.number().int().min(0).max(4_294_967_295),
  type: z.literal("recraft"),
})

export const DesignerVectorAssetRefSchema = z.object({
  assetId: AssetIdSchema,
  byteLength: z
    .number()
    .int()
    .positive()
    .max(1024 * 1024),
  contentType: z.literal("image/svg+xml"),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  height: z.number().positive().max(4096),
  kind: z.literal("vector"),
  name: z.string().min(1).max(240),
  pathCount: z.number().int().positive().max(120),
  source: DesignerVectorAssetSourceSchema,
  width: z.number().positive().max(4096),
})

export type DesignerVectorAssetRef = z.infer<
  typeof DesignerVectorAssetRefSchema
>

export const DesignerStoredAssetRefSchema = z.union([
  DesignerAssetRefSchema,
  DesignerVectorAssetRefSchema,
])

export type DesignerStoredAssetRef = z.infer<
  typeof DesignerStoredAssetRefSchema
>

export const GraphicDesignSkillIdSchema = z.enum([
  "logo-design",
  "social-post",
  "marketing-creative",
  "brand-application",
  "design-refinement",
])

export type GraphicDesignSkillId = z.infer<typeof GraphicDesignSkillIdSchema>

export const DesignerModelIdSchema = z.enum([
  "xai/grok-4.1-fast-non-reasoning",
  "google/gemini-2.5-flash-lite",
  "moonshotai/kimi-k3",
])

export type DesignerModelId = z.infer<typeof DesignerModelIdSchema>

export const DEFAULT_DESIGNER_MODEL_ID =
  DesignerModelIdSchema.enum["moonshotai/kimi-k3"]

export const DESIGNER_MODEL_CATALOG = [
  {
    contextWindowTokens: 1_000_000,
    description: "Lowest-latency canvas work",
    id: DesignerModelIdSchema.enum["xai/grok-4.1-fast-non-reasoning"],
    isSelectable: false,
    name: "Grok 4.1 Fast",
    role: "Fast",
  },
  {
    contextWindowTokens: 1_048_576,
    description: "Balanced speed and design reasoning",
    id: DesignerModelIdSchema.enum["google/gemini-2.5-flash-lite"],
    isSelectable: true,
    name: "Gemini 2.5 Flash Lite",
    role: "Balanced",
  },
  {
    contextWindowTokens: 1_000_000,
    description: "Highest-quality design and recovery",
    id: DesignerModelIdSchema.enum["moonshotai/kimi-k3"],
    isSelectable: true,
    name: "Kimi K3",
    role: "Quality",
  },
] as const satisfies readonly {
  contextWindowTokens: number
  description: string
  id: DesignerModelId
  isSelectable: boolean
  name: string
  role: "Fast" | "Balanced" | "Quality"
}[]

export const DesignerModelSelectionSchema = z.object({
  modelId: DesignerModelIdSchema,
})

export type DesignerModelSelection = z.infer<
  typeof DesignerModelSelectionSchema
>

export const DesignerCanvasSnapshotSchema = z.object({
  scene: z.json(),
  sceneVersion: z.number().int().nonnegative(),
})

export type DesignerCanvasSnapshot = z.infer<
  typeof DesignerCanvasSnapshotSchema
>

export const DesignerTurnContextSchema = z.object({
  kind: z.literal("designer-turn-context"),
  version: z.literal(1),
  canvasSnapshot: DesignerCanvasSnapshotSchema.optional(),
  designerAssets: z.array(DesignerAssetRefSchema).max(3).optional(),
  graphicDesignSkill: GraphicDesignSkillIdSchema.optional(),
  modelSelection: DesignerModelSelectionSchema,
})

export type DesignerTurnContext = z.infer<typeof DesignerTurnContextSchema>

export const FinalizeDesignerAssetRequestSchema = z.object({
  assetId: AssetIdSchema,
  name: z.string().min(1).max(240),
  pathname: z.string().min(1).max(1024),
})

export type FinalizeDesignerAssetRequest = z.infer<
  typeof FinalizeDesignerAssetRequestSchema
>

export const FinalizeDesignerAssetResponseSchema = z.object({
  asset: DesignerAssetRefSchema,
})

export type FinalizeDesignerAssetResponse = z.infer<
  typeof FinalizeDesignerAssetResponseSchema
>

export const SetImageFillFromAssetInputSchema = z.object({
  asset_id: AssetIdSchema,
  id: z.string().min(1),
  scale_mode: z.enum(["FILL", "FIT", "CROP", "TILE"]).optional(),
})

export type SetImageFillFromAssetInput = z.infer<
  typeof SetImageFillFromAssetInputSchema
>

export const ImportSvgFromAssetInputSchema = z.object({
  asset_id: AssetIdSchema,
  name: z.string().min(1).max(240).optional(),
  parent_id: z.string().min(1).optional(),
  target_width: z.number().min(32).max(1200).optional(),
  x: z.number().finite().min(-4096).max(4096).optional(),
  y: z.number().finite().min(-4096).max(4096).optional(),
})

export type ImportSvgFromAssetInput = z.infer<
  typeof ImportSvgFromAssetInputSchema
>

function sanitizeFilenamePart(value: string) {
  const sanitized = value
    .normalize("NFKC")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_.]+|[-_.]+$/g, "")
    .slice(0, 120)

  return sanitized || "image"
}

export function createAssetId(uuid = crypto.randomUUID()): AssetId {
  return AssetIdSchema.parse(`${ASSET_ID_PREFIX}${uuid}`)
}

export function encodeDesignerAssetFilename(
  assetId: AssetId,
  originalName: string
) {
  return `${DESIGNER_ASSET_FILENAME_PREFIX}${assetId}__${sanitizeFilenamePart(originalName)}.webp`
}

export function parseDesignerAssetFilename(filename: string | undefined): {
  assetId: AssetId
  name: string
} | null {
  if (!filename?.startsWith(DESIGNER_ASSET_FILENAME_PREFIX)) {
    return null
  }

  const encoded = filename.slice(DESIGNER_ASSET_FILENAME_PREFIX.length)
  const separatorIndex = encoded.indexOf("__")
  if (separatorIndex < 0) {
    return null
  }

  const parsedId = AssetIdSchema.safeParse(encoded.slice(0, separatorIndex))
  if (!parsedId.success) {
    return null
  }

  const name = encoded
    .slice(separatorIndex + 2)
    .replace(/\.webp$/i, "")
    .replace(/-/g, " ")
    .trim()

  return { assetId: parsedId.data, name: name || "Image" }
}

export function getDesignerAssetContentPath(
  assetId: AssetId,
  variant: "full" | "thumbnail" = "full"
) {
  const query = variant === "thumbnail" ? "?variant=thumbnail" : ""
  return `/api/assets/${encodeURIComponent(assetId)}/content${query}`
}
