import { z } from "zod"

export * from "./documents"

export const AGENT_BRIDGE_PROTOCOL_VERSION = "0.3.0"
export const LEGACY_AGENT_BRIDGE_PROTOCOL_VERSION = "0.2.0"

export const BridgeErrorCode = {
  Busy: "BRIDGE_BUSY",
  BridgeDisconnected: "BRIDGE_DISCONNECTED",
  InvalidRequest: "INVALID_REQUEST",
  MethodNotFound: "METHOD_NOT_FOUND",
  MultipleActiveEditors: "MULTIPLE_ACTIVE_EDITORS",
  NoActiveEditor: "NO_ACTIVE_EDITOR",
  EditorNotConnected: "EDITOR_NOT_CONNECTED",
  SelectedEditorDisconnected: "SELECTED_EDITOR_DISCONNECTED",
  TargetDisconnected: "TARGET_DISCONNECTED",
  LeaseLost: "LEASE_LOST",
  InsufficientScope: "INSUFFICIENT_SCOPE",
  LegacyMcpUrlExpired: "LEGACY_MCP_URL_EXPIRED",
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

export const BridgeTargetSchema = z
  .object({
    browserSessionId: z.string().min(1).max(200),
    clientId: z.uuidv4(),
    documentId: z.uuidv4(),
  })
  .strict()

export const ActiveEditorSelectionSourceSchema = z.enum([
  "legacy",
  "explicit",
  "focused",
  "last-active",
  "sole",
])

export const ActiveEditorSummarySchema = z
  .object({
    browserSessionId: z.string().min(1).max(200),
    clientId: z.uuidv4(),
    connectedAt: z.number().int().positive(),
    documentId: z.uuidv4(),
    focused: z.boolean(),
    lastInteractionAt: z.number().int().nonnegative(),
    selected: z.boolean().default(false),
    title: z.string().min(1).max(240),
    visible: z.boolean(),
  })
  .strict()

export const ActiveEditorResolutionSchema = z
  .object({
    editor: ActiveEditorSummarySchema,
    selectionSource: ActiveEditorSelectionSourceSchema,
    target: BridgeTargetSchema,
  })
  .strict()

export const BridgeRouterSummarySchema = z
  .object({
    active: ActiveEditorResolutionSchema.nullable(),
    ambiguous: z.boolean(),
    editors: z.array(ActiveEditorSummarySchema).max(100),
  })
  .strict()

export const BridgeRouterRequestSchema = z.discriminatedUnion("type", [
  z
    .object({
      legacyDocumentId: z.uuidv4().optional(),
      routingKey: z.string().min(16).max(200),
      type: z.literal("router.resolve"),
    })
    .strict(),
  z
    .object({
      legacyDocumentId: z.uuidv4().optional(),
      routingKey: z.string().min(16).max(200),
      type: z.literal("router.summary"),
    })
    .strict(),
  z
    .object({
      documentId: z.uuidv4(),
      legacyDocumentId: z.uuidv4().optional(),
      routingKey: z.string().min(16).max(200),
      type: z.literal("router.select"),
    })
    .strict(),
  z
    .object({
      legacyDocumentId: z.uuidv4().optional(),
      routingKey: z.string().min(16).max(200),
      type: z.literal("router.clear-selection"),
    })
    .strict(),
  z
    .object({
      request: BridgeRequestSchema,
      target: BridgeTargetSchema,
      type: z.literal("router.dispatch"),
    })
    .strict(),
  z
    .object({
      clientId: z.uuidv4().optional(),
      documentId: z.uuidv4(),
      type: z.literal("router.revoke"),
    })
    .strict(),
])

export const CreateAgentBridgeTicketRequestSchema = z
  .object({
    browserSessionId: z.string().min(1).max(200),
    clientId: z.uuidv4(),
    documentId: z.uuidv4(),
    leaseToken: z.string().min(32).max(256),
  })
  .strict()

export const CreateAgentBridgeTicketResponseSchema = z
  .object({
    bridgeRoomId: BridgeRoomIdSchema,
    expiresAt: z.iso.datetime(),
    protocolVersion: z.literal(AGENT_BRIDGE_PROTOCOL_VERSION),
    ticket: z.string().min(32),
  })
  .strict()

export const BridgeTicketClaimsSchema = z
  .object({
    aud: z.literal("designer-partykit"),
    bridgeRoomId: BridgeRoomIdSchema,
    browserSessionId: z.string().min(1).max(200),
    clientId: z.uuidv4(),
    documentId: z.uuidv4(),
    exp: z.number().int().positive(),
    iat: z.number().int().positive(),
    iss: z.literal("designer-agent"),
    jti: z.string().min(16).max(200),
    sub: z.string().min(1).max(200),
    title: z.string().min(1).max(240),
  })
  .strict()

export const BridgeReadyMessageSchema = z
  .object({
    bridgeRoomId: BridgeRoomIdSchema,
    browserSessionId: z.string().min(1).max(200),
    documentId: z.uuidv4(),
    protocolVersion: z.literal(AGENT_BRIDGE_PROTOCOL_VERSION),
    type: z.literal("bridge.ready"),
  })
  .strict()

export const BridgeRequestMessageSchema = z
  .object({
    request: BridgeRequestSchema,
    target: BridgeTargetSchema,
    type: z.literal("bridge.request"),
  })
  .strict()

export const BridgeReplacedMessageSchema = z
  .object({
    reason: z.literal("DOCUMENT_SESSION_REPLACED"),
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

export const BridgeAuthenticateMessageSchema = z
  .object({
    ticket: z.string().min(32),
    type: z.literal("bridge.authenticate"),
  })
  .strict()

export const BridgePresenceMessageSchema = z
  .object({
    focused: z.boolean(),
    lastInteractionAt: z.number().int().nonnegative(),
    title: z.string().min(1).max(240).optional(),
    type: z.literal("bridge.presence"),
    visible: z.boolean(),
  })
  .strict()

export const BridgeClientMessageSchema = z.discriminatedUnion("type", [
  BridgeAuthenticateMessageSchema,
  BridgePresenceMessageSchema,
  BridgeResponseMessageSchema,
])

export const LegacyBridgeReadyMessageSchema = z
  .object({
    protocolVersion: z.literal(LEGACY_AGENT_BRIDGE_PROTOCOL_VERSION),
    roomId: BridgeRoomIdSchema,
    sessionId: z.string().min(1),
    type: z.literal("bridge.ready"),
  })
  .strict()

export const LegacyBridgeRequestMessageSchema = z
  .object({
    request: BridgeRequestSchema,
    type: z.literal("bridge.request"),
  })
  .strict()

export const LegacyBridgeReplacedMessageSchema = z
  .object({
    reason: z.literal("SESSION_REPLACED"),
    type: z.literal("bridge.replaced"),
  })
  .strict()

export const LegacyBridgeServerMessageSchema = z.discriminatedUnion("type", [
  LegacyBridgeReadyMessageSchema,
  LegacyBridgeRequestMessageSchema,
  LegacyBridgeReplacedMessageSchema,
])

export const LegacyBridgeClientMessageSchema = z.discriminatedUnion("type", [
  BridgeResponseMessageSchema,
])

export type BridgeRequest = z.infer<typeof BridgeRequestSchema>
export type BridgeError = z.infer<typeof BridgeErrorSchema>
export type BridgeResponse = z.infer<typeof BridgeResponseSchema>
export type BridgeSuccessResponse = z.infer<typeof BridgeSuccessResponseSchema>
export type BridgeErrorResponse = z.infer<typeof BridgeErrorResponseSchema>
export type BridgeRoomId = z.infer<typeof BridgeRoomIdSchema>
export type BridgeTarget = z.infer<typeof BridgeTargetSchema>
export type ActiveEditorSelectionSource = z.infer<
  typeof ActiveEditorSelectionSourceSchema
>
export type ActiveEditorSummary = z.infer<typeof ActiveEditorSummarySchema>
export type ActiveEditorResolution = z.infer<
  typeof ActiveEditorResolutionSchema
>
export type BridgeRouterSummary = z.infer<typeof BridgeRouterSummarySchema>
export type BridgeRouterRequest = z.infer<typeof BridgeRouterRequestSchema>
export type CreateAgentBridgeTicketRequest = z.infer<
  typeof CreateAgentBridgeTicketRequestSchema
>
export type CreateAgentBridgeTicketResponse = z.infer<
  typeof CreateAgentBridgeTicketResponseSchema
>
export type BridgeTicketClaims = z.infer<typeof BridgeTicketClaimsSchema>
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

export const GRAPHIC_DESIGN_FORMAT_IDS = [
  "youtube-thumbnail",
  "social-square",
  "social-story",
  "landscape-ad",
] as const

export const GraphicDesignFormatIdSchema = z.enum(GRAPHIC_DESIGN_FORMAT_IDS)

export type GraphicDesignFormatId = z.infer<typeof GraphicDesignFormatIdSchema>

export const GraphicDesignFormatSelectionSchema = z.union([
  z.literal("auto"),
  GraphicDesignFormatIdSchema,
])

export type GraphicDesignFormatSelection = z.infer<
  typeof GraphicDesignFormatSelectionSchema
>

export const GRAPHIC_DESIGN_FORMAT_PRESETS = [
  {
    aliases: ["youtube", "video thumbnail", "16:9", "1280x720"],
    aspectRatio: "16:9",
    height: 720,
    id: GraphicDesignFormatIdSchema.enum["youtube-thumbnail"],
    label: "YouTube thumbnail",
    shortLabel: "YouTube",
    width: 1280,
  },
  {
    aliases: ["instagram post", "square post", "1:1", "1080x1080"],
    aspectRatio: "1:1",
    height: 1080,
    id: GraphicDesignFormatIdSchema.enum["social-square"],
    label: "Square social post",
    shortLabel: "Square",
    width: 1080,
  },
  {
    aliases: [
      "instagram story",
      "reel cover",
      "vertical story",
      "9:16",
      "1080x1920",
    ],
    aspectRatio: "9:16",
    height: 1920,
    id: GraphicDesignFormatIdSchema.enum["social-story"],
    label: "Story / reel graphic",
    shortLabel: "Story",
    width: 1080,
  },
  {
    aliases: ["landscape ad", "social ad", "1.91:1", "1200x628"],
    aspectRatio: "300:157",
    height: 628,
    id: GraphicDesignFormatIdSchema.enum["landscape-ad"],
    label: "Landscape ad",
    shortLabel: "Ad",
    width: 1200,
  },
] as const satisfies readonly {
  aliases: readonly string[]
  aspectRatio: string
  height: number
  id: GraphicDesignFormatId
  label: string
  shortLabel: string
  width: number
}[]

export function getGraphicDesignFormatPreset(id: GraphicDesignFormatId) {
  return GRAPHIC_DESIGN_FORMAT_PRESETS.find((preset) => preset.id === id)
}

export const DesignerFormatResolutionSchema = z.discriminatedUnion("status", [
  z.object({
    height: z.number().int().positive(),
    id: GraphicDesignFormatIdSchema,
    source: z.enum(["selected", "explicit", "inferred", "default"]),
    status: z.literal("resolved"),
    width: z.number().int().positive(),
  }),
  z.object({
    height: z.number().int().positive(),
    status: z.literal("unsupported-custom"),
    width: z.number().int().positive(),
  }),
])

export type DesignerFormatResolution = z.infer<
  typeof DesignerFormatResolutionSchema
>

const EXPLICIT_DIMENSION_PATTERN = /\b(\d{2,4})\s*(?:x|×)\s*(\d{2,4})\b/i

export function resolveGraphicDesignFormat(
  prompt: string,
  selection: GraphicDesignFormatSelection
): DesignerFormatResolution {
  if (selection !== "auto") {
    const preset = getGraphicDesignFormatPreset(selection)
    if (!preset) {
      throw new Error(`Unknown graphic design format: ${selection}`)
    }
    return {
      height: preset.height,
      id: preset.id,
      source: "selected",
      status: "resolved",
      width: preset.width,
    }
  }

  const normalizedPrompt = prompt.toLowerCase()
  const explicitDimensions = normalizedPrompt.match(EXPLICIT_DIMENSION_PATTERN)
  if (explicitDimensions) {
    const width = Number(explicitDimensions[1])
    const height = Number(explicitDimensions[2])
    const preset = GRAPHIC_DESIGN_FORMAT_PRESETS.find(
      (candidate) => candidate.width === width && candidate.height === height
    )
    if (!preset) {
      return { height, status: "unsupported-custom", width }
    }
    return {
      height: preset.height,
      id: preset.id,
      source: "explicit",
      status: "resolved",
      width: preset.width,
    }
  }

  const inferredId: GraphicDesignFormatId | undefined =
    /\b(?:story|reel cover|reels cover|vertical social)\b/.test(
      normalizedPrompt
    )
      ? "social-story"
      : /\b(?:youtube|video thumbnail|episode thumbnail)\b/.test(
            normalizedPrompt
          )
        ? "youtube-thumbnail"
        : /\b(?:landscape ad|digital ad|social ad|campaign ad|advert)\b/.test(
              normalizedPrompt
            )
          ? "landscape-ad"
          : /\b(?:instagram|social post|square post)\b/.test(normalizedPrompt)
            ? "social-square"
            : undefined
  const preset = getGraphicDesignFormatPreset(inferredId ?? "social-square")
  if (!preset) {
    throw new Error("Default graphic design format is unavailable.")
  }

  return {
    height: preset.height,
    id: preset.id,
    source: inferredId ? "inferred" : "default",
    status: "resolved",
    width: preset.width,
  }
}

export const GraphicDesignSkillIdSchema = z.enum([
  "youtube-thumbnail",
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
  formatResolution: DesignerFormatResolutionSchema.optional(),
  formatSelection: GraphicDesignFormatSelectionSchema.optional(),
  graphicDesignSkill: GraphicDesignSkillIdSchema.optional(),
  modelSelection: DesignerModelSelectionSchema,
})

export type DesignerTurnContext = z.infer<typeof DesignerTurnContextSchema>

export const DesignerAssetUploadIntentRequestSchema = z.object({
  assetId: AssetIdSchema,
  byteLength: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  name: z.string().min(1).max(240),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
})

export const DesignerAssetUploadIntentResponseSchema = z.object({
  expiresAt: z.iso.datetime(),
  headers: z.record(z.string(), z.string()),
  pathname: z.string().min(1).max(1024),
  uploadUrl: z.url(),
})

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
