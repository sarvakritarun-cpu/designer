import { mkdir, writeFile } from "node:fs/promises"
import { dirname } from "node:path"

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js"
import { z } from "zod"
import {
  ActiveEditorResolutionSchema,
  BridgeRouterSummarySchema,
  ImportSvgFromAssetInputSchema,
  SetImageFillFromAssetInputSchema,
} from "@workspace/agent-contracts"

import {
  AGENT_MCP_PROTOCOL_VERSION,
  AGENT_MCP_SERVER_NAME,
} from "./config/constants"
import { readAgentMcpConfig, type AgentMcpConfig } from "./config/env"
import { BridgeErrorCode } from "./bridge/errors"
import { ServerInfoSchema, type ServerInfo } from "./bridge/protocol"
import {
  EmptyBridgeSessionSummary,
  type ActiveEditorRouter,
  type BridgeSessionCoordinator,
} from "./bridge/sessions"
import {
  DESIGN_PRINCIPLES,
  type DesignIntent,
  type DesignQualityReport,
  type RenderDesignNodeInput,
  validateSocialPostDesign,
} from "./design-quality"

export const PHASE_1_TOOL_NAMES = ["ping", "server_info"] as const
export const ACTIVE_EDITOR_TOOL_NAMES = [
  "get_active_design",
  "list_open_designs",
  "select_active_design",
  "clear_active_design_selection",
] as const
export const PHASE_3_TOOL_NAMES = [
  "describe_scene",
  "describe_selection",
  "get_image",
  "get_node",
  "list_pages",
] as const
export const PHASE_4_TOOL_NAMES = [
  "set_node_props",
  "undo_agent_action",
] as const
export const PHASE_5_TOOL_NAMES = ["batch_update"] as const
export const PHASE_6_TOOL_NAMES = ["create_node", "delete_node"] as const
export const PHASE_7_TOOL_NAMES = ["validate_design", "render_design"] as const
export const PHASE_8_TOOL_NAMES = [
  "run_core_tool",
  "render",
  "set_fill",
  "set_stroke",
  "set_text",
  "set_text_properties",
  "set_font",
  "set_text_resize",
  "set_blend",
  "set_effects",
  "set_image_fill",
  "set_image_fill_from_asset",
  "import_svg_from_asset",
  "import_svg",
  "insert_icon",
  "fetch_icons",
  "search_icons",
  "list_fonts",
  "list_available_fonts",
  "export_image",
  "analyze_colors",
  "analyze_typography",
  "analyze_spacing",
] as const
export const AGENT_MCP_TOOL_NAMES = [
  ...PHASE_1_TOOL_NAMES,
  ...ACTIVE_EDITOR_TOOL_NAMES,
  ...PHASE_3_TOOL_NAMES,
  ...PHASE_4_TOOL_NAMES,
  ...PHASE_5_TOOL_NAMES,
  ...PHASE_6_TOOL_NAMES,
  ...PHASE_7_TOOL_NAMES,
  ...PHASE_8_TOOL_NAMES,
] as const

export type Phase1ToolName = (typeof PHASE_1_TOOL_NAMES)[number]
export type Phase3ToolName = (typeof PHASE_3_TOOL_NAMES)[number]
export type Phase4ToolName = (typeof PHASE_4_TOOL_NAMES)[number]
export type Phase5ToolName = (typeof PHASE_5_TOOL_NAMES)[number]
export type Phase6ToolName = (typeof PHASE_6_TOOL_NAMES)[number]
export type Phase7ToolName = (typeof PHASE_7_TOOL_NAMES)[number]
export type Phase8ToolName = (typeof PHASE_8_TOOL_NAMES)[number]
export type AgentMcpToolName = (typeof AGENT_MCP_TOOL_NAMES)[number]

export type AgentMcpServerOptions = {
  bridgeAuthConfigured?: boolean
  bridgeRoomId?: string | null
  bridgeTransport?: "partykit" | "postgres"
  bridgeRouting?: "document-room" | "authenticated-active-editor"
  config?: AgentMcpConfig
  router?: ActiveEditorRouter
  sessions?: BridgeSessionCoordinator
}

export type AgentMcpToolSchema = Record<string, z.ZodType>

export type AgentMcpToolDefinition = {
  annotations?: {
    destructiveHint?: boolean
    idempotentHint?: boolean
    openWorldHint?: boolean
    readOnlyHint?: boolean
    title?: string
  }
  description: string
  handler: (args: Record<string, unknown>) => Promise<CallToolResult>
  inputSchema?: AgentMcpToolSchema
  name: AgentMcpToolName
  outputSchema?: AgentMcpToolSchema
  requiredScope: "designer:read" | "designer:write"
}

export type PingResult = {
  ok: true
  protocolVersion: string
  serverName: string
}

type StructuredToolResult = CallToolResult & {
  structuredContent: Record<string, unknown>
}

function toToolResult(
  structuredContent: Record<string, unknown>
): StructuredToolResult {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(structuredContent, null, 2),
      },
    ],
    structuredContent,
  }
}

function withImageContent(
  toolResult: StructuredToolResult,
  nested = false
): StructuredToolResult {
  const source = nested
    ? isRecord(toolResult.structuredContent.result)
      ? toolResult.structuredContent.result
      : null
    : toolResult.structuredContent
  if (
    !source ||
    typeof source.base64 !== "string" ||
    typeof source.mimeType !== "string" ||
    !source.mimeType.startsWith("image/")
  ) {
    return toolResult
  }

  const metadata = Object.fromEntries(
    Object.entries(source).filter(([key]) => key !== "base64")
  )
  const structuredContent = nested
    ? { ...toolResult.structuredContent, result: metadata }
    : metadata

  return {
    content: [
      {
        data: source.base64,
        mimeType: source.mimeType,
        type: "image",
      },
      {
        text: JSON.stringify(structuredContent, null, 2),
        type: "text",
      },
    ],
    structuredContent,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function errorToolResult(code: string, message: string) {
  return toToolResult({
    error: { code, message },
    ok: false,
  })
}

function routingErrorResult(error: unknown) {
  const coded = error as { code?: unknown; message?: unknown }
  return errorToolResult(
    typeof coded?.code === "string"
      ? coded.code
      : BridgeErrorCode.BridgeDisconnected,
    typeof coded?.message === "string"
      ? coded.message
      : "Active editor routing failed."
  )
}

const READ_SCOPE_TOOLS = new Set<AgentMcpToolName>([
  "ping",
  "server_info",
  "get_active_design",
  "list_open_designs",
  "select_active_design",
  "clear_active_design_selection",
  "describe_scene",
  "describe_selection",
  "get_image",
  "get_node",
  "list_pages",
  "validate_design",
  "render_design",
  "render",
  "fetch_icons",
  "search_icons",
  "list_fonts",
  "list_available_fonts",
  "export_image",
  "analyze_colors",
  "analyze_typography",
  "analyze_spacing",
])

function requiredScopeForTool(
  name: AgentMcpToolName
): "designer:read" | "designer:write" {
  return READ_SCOPE_TOOLS.has(name) ? "designer:read" : "designer:write"
}

function designQualityFailure(report: DesignQualityReport) {
  const messages = report.issues
    .filter(({ severity }) => severity === "error")
    .map(
      ({ message, nodePath }) => `${nodePath ? `${nodePath}: ` : ""}${message}`
    )

  return toToolResult({
    error: {
      code: "DESIGN_QUALITY_FAILED",
      message: `Design quality gate failed. ${messages.join(" ")}`,
    },
    ok: false,
    qualityReport: report,
  })
}

async function writeExportImagePath(
  toolResult: StructuredToolResult,
  outputPath: string
) {
  const nestedResult = isRecord(toolResult.structuredContent.result)
    ? toolResult.structuredContent.result
    : null
  if (!nestedResult || typeof nestedResult.base64 !== "string") {
    return toolResult
  }

  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, Buffer.from(nestedResult.base64, "base64"))

  const resultWithoutBase64 = Object.fromEntries(
    Object.entries(nestedResult).filter(([key]) => key !== "base64")
  )
  return toToolResult({
    ...toolResult.structuredContent,
    result: {
      ...resultWithoutBase64,
      path: outputPath,
    },
  })
}

function createBridgeRequest(method: string, params?: unknown) {
  return {
    id: `mcp_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    method,
    params,
  }
}

async function forwardReadTool(
  sessions: BridgeSessionCoordinator | undefined,
  method: string,
  params?: unknown
) {
  const responsePromise = sessions?.sendToActive(
    createBridgeRequest(method, params)
  )
  if (!responsePromise) {
    return errorToolResult(
      BridgeErrorCode.BridgeDisconnected,
      "No active editor bridge session is connected."
    )
  }

  try {
    const response = await responsePromise
    if (!response.ok) {
      return errorToolResult(response.error.code, response.error.message)
    }

    return toToolResult(
      isRecord(response.result) ? response.result : { result: response.result }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return errorToolResult(
      message.toLowerCase().includes("timed out")
        ? BridgeErrorCode.Timeout
        : BridgeErrorCode.BridgeDisconnected,
      message
    )
  }
}

export function getServerInfo(
  config = readAgentMcpConfig(),
  sessions?: BridgeSessionCoordinator,
  bridgeAuthConfigured = false,
  bridgeMetadata: {
    roomId?: string | null
    routing?: "document-room" | "authenticated-active-editor"
    transport?: "partykit" | "postgres"
  } = {}
): ServerInfo {
  const sessionSummary = sessions?.getSummary() ?? EmptyBridgeSessionSummary
  const activeRouter =
    sessions && "getRouterSummary" in sessions
      ? (sessions as unknown as ActiveEditorRouter)
      : null

  return ServerInfoSchema.parse({
    activeSessionId: sessionSummary.sessionId,
    bridgeAuthConfigured,
    bridgeConnected: sessionSummary.state === "connected",
    bridgeConnectedAt: sessionSummary.connectedAt,
    bridgeHost: config.bridgeHost,
    bridgeLastSeenAt: sessionSummary.lastSeenAt,
    bridgePort: config.bridgePort,
    bridgeRoomId: bridgeMetadata.roomId ?? null,
    bridgeRouting: bridgeMetadata.routing ?? "document-room",
    bridgeTransport: bridgeMetadata.transport ?? "postgres",
    activeDocument: activeRouter
      ? (() => {
          const active = activeRouter.getRouterSummary().active
          return active
            ? {
                documentId: active.editor.documentId,
                selectionSource: active.selectionSource,
                title: active.editor.title,
              }
            : null
        })()
      : null,
    protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
    requestTimeoutMs: config.requestTimeoutMs,
    serverName: AGENT_MCP_SERVER_NAME,
  })
}

export function getPingResult(): PingResult {
  return {
    ok: true,
    protocolVersion: AGENT_MCP_PROTOCOL_VERSION,
    serverName: AGENT_MCP_SERVER_NAME,
  }
}

export function createAgentMcpToolCatalog(
  options: AgentMcpServerOptions = {}
): AgentMcpToolDefinition[] {
  const config = options.config ?? readAgentMcpConfig()
  const sessions = options.sessions
  const router = options.router
  const tools: AgentMcpToolDefinition[] = []
  const server = {
    registerTool(
      name: string,
      definition: {
        annotations?: AgentMcpToolDefinition["annotations"]
        description?: string
        inputSchema?: AgentMcpToolSchema | z.ZodType
        outputSchema?: AgentMcpToolSchema | z.ZodType
      },
      // The SDK derives each callback's argument type from its Zod schema.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      handler: (args: any) => Promise<CallToolResult>
    ) {
      const toSchemaShape = (
        schema: AgentMcpToolSchema | z.ZodType | undefined
      ) => {
        if (!schema) return undefined
        const unwrapped =
          schema instanceof z.ZodOptional ? schema.unwrap() : schema
        return unwrapped instanceof z.ZodObject
          ? unwrapped.shape
          : (unwrapped as AgentMcpToolSchema)
      }

      tools.push({
        annotations: definition.annotations,
        description: definition.description ?? "",
        handler,
        inputSchema: toSchemaShape(definition.inputSchema),
        name: name as AgentMcpToolName,
        outputSchema: toSchemaShape(definition.outputSchema),
        requiredScope: requiredScopeForTool(name as AgentMcpToolName),
      })
    },
  }

  server.registerTool(
    "ping",
    {
      description: "Check that the Designer Agent MCP server is running.",
      outputSchema: {
        ok: z.literal(true),
        protocolVersion: z.string(),
        serverName: z.string(),
      },
    },
    async () => toToolResult(getPingResult())
  )

  server.registerTool(
    "server_info",
    {
      description:
        "Return server metadata and current editor bridge connection status.",
      outputSchema: {
        activeDocument: z
          .object({
            documentId: z.string().uuid(),
            selectionSource: z.enum([
              "legacy",
              "explicit",
              "focused",
              "last-active",
              "sole",
            ]),
            title: z.string(),
          })
          .nullable(),
        activeSessionId: z.string().nullable(),
        bridgeAuthConfigured: z.boolean(),
        bridgeConnected: z.boolean(),
        bridgeConnectedAt: z.number().nullable(),
        bridgeHost: z.string(),
        bridgeLastSeenAt: z.number().nullable(),
        bridgePort: z.number(),
        bridgeRoomId: z.string().uuid().nullable(),
        bridgeRouting: z.enum(["document-room", "authenticated-active-editor"]),
        bridgeTransport: z.enum(["partykit", "postgres"]),
        protocolVersion: z.string(),
        requestTimeoutMs: z.number(),
        serverName: z.string(),
      },
    },
    async () =>
      toToolResult(
        getServerInfo(config, sessions, options.bridgeAuthConfigured ?? false, {
          roomId: options.bridgeRoomId,
          routing: options.bridgeRouting,
          transport: options.bridgeTransport,
        })
      )
  )

  const activeEditorToolOutputSchema = {
    editor: ActiveEditorResolutionSchema.shape.editor.optional(),
    error: z.object({ code: z.string(), message: z.string() }).optional(),
    ok: z.boolean(),
    selectionSource:
      ActiveEditorResolutionSchema.shape.selectionSource.optional(),
    target: ActiveEditorResolutionSchema.shape.target.optional(),
  }

  server.registerTool(
    "get_active_design",
    {
      description:
        "Resolve the editable design that this MCP session will currently target.",
      outputSchema: activeEditorToolOutputSchema,
    },
    async () => {
      if (!router) {
        return errorToolResult(
          BridgeErrorCode.BridgeDisconnected,
          "Authenticated active-editor routing is not enabled."
        )
      }
      try {
        const active = await router.resolveActive()
        return toToolResult({ ok: true, ...active })
      } catch (error) {
        return routingErrorResult(error)
      }
    }
  )

  server.registerTool(
    "list_open_designs",
    {
      description:
        "List editable browser designs connected for the authenticated user.",
      outputSchema: {
        active: BridgeRouterSummarySchema.shape.active.optional(),
        ambiguous: z.boolean().optional(),
        editors: BridgeRouterSummarySchema.shape.editors.optional(),
        error: z.object({ code: z.string(), message: z.string() }).optional(),
        ok: z.boolean(),
      },
    },
    async () => {
      if (!router) {
        return errorToolResult(
          BridgeErrorCode.BridgeDisconnected,
          "Authenticated active-editor routing is not enabled."
        )
      }
      try {
        const summary = await router.refreshRouter()
        return toToolResult({ ok: true, ...summary })
      } catch (error) {
        return routingErrorResult(error)
      }
    }
  )

  server.registerTool(
    "select_active_design",
    {
      description:
        "Pin an open editable design as the target for the current MCP session.",
      inputSchema: { documentId: z.string().uuid() },
      outputSchema: activeEditorToolOutputSchema,
    },
    async ({ documentId }) => {
      if (!router) {
        return errorToolResult(
          BridgeErrorCode.BridgeDisconnected,
          "Authenticated active-editor routing is not enabled."
        )
      }
      try {
        const active = await router.select(String(documentId))
        return toToolResult({ ok: true, ...active })
      } catch (error) {
        return routingErrorResult(error)
      }
    }
  )

  server.registerTool(
    "clear_active_design_selection",
    {
      description:
        "Clear the MCP-session design pin and return routing to browser activity.",
      outputSchema: activeEditorToolOutputSchema,
    },
    async () => {
      if (!router) {
        return errorToolResult(
          BridgeErrorCode.BridgeDisconnected,
          "Authenticated active-editor routing is not enabled."
        )
      }
      try {
        const active = await router.clearSelection()
        return toToolResult({ ok: true, ...active })
      } catch (error) {
        return routingErrorResult(error)
      }
    }
  )

  const readToolOutputSchema = {
    byteLength: z.number().optional(),
    children: z.unknown().optional(),
    currentPage: z.unknown().optional(),
    currentPageId: z.string().optional(),
    documentName: z.string().optional(),
    error: z
      .object({
        code: z.string(),
        message: z.string(),
      })
      .optional(),
    hash: z.string().optional(),
    imageAssets: z.unknown().optional(),
    mimeType: z.string().optional(),
    node: z.unknown().optional(),
    nodeCountsByType: z.record(z.string(), z.number()).optional(),
    nodes: z.unknown().optional(),
    ok: z.boolean().optional(),
    pageCount: z.number().optional(),
    pages: z.unknown().optional(),
    parent: z.unknown().nullable().optional(),
    result: z.unknown().optional(),
    selectedCount: z.number().optional(),
    selectedIds: z.array(z.string()).optional(),
    selection: z.unknown().optional(),
    totalNodesOnPage: z.number().optional(),
    tree: z.unknown().optional(),
    truncated: z.boolean().optional(),
  }
  const setNodePropsOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean(),
    canUndoBefore: z.boolean(),
    changedNodeIds: z.array(z.string()),
    sceneVersionAfter: z.number(),
    sceneVersionBefore: z.number(),
    success: z.boolean(),
  }
  const batchUpdateOutputSchema = {
    ...setNodePropsOutputSchema,
    operationResults: z.array(
      z.object({
        changed: z.boolean(),
        changedKeys: z.array(z.string()),
        id: z.string(),
        index: z.number(),
      })
    ),
  }
  const createNodeOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean(),
    canUndoBefore: z.boolean(),
    createdNodeId: z.string(),
    node: z.unknown().nullable(),
    parentId: z.string(),
    sceneVersionAfter: z.number(),
    sceneVersionBefore: z.number(),
    selectedIds: z.array(z.string()),
    success: z.boolean(),
  }
  const deleteNodeOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean(),
    canUndoBefore: z.boolean(),
    deletedNodeIds: z.array(z.string()),
    sceneVersionAfter: z.number(),
    sceneVersionBefore: z.number(),
    skippedLockedNodeIds: z.array(z.string()),
    success: z.boolean(),
  }
  const renderDesignNodeTypeSchema = z.enum([
    "FRAME",
    "GROUP",
    "SECTION",
    "RECTANGLE",
    "ELLIPSE",
    "LINE",
    "POLYGON",
    "STAR",
    "TEXT",
  ])
  const maxRenderDesignSchemaDepth = 8

  // MCP serializes z.lazy recursion as draft-7 definitions, which some model
  // providers reject. Materialize the editor's finite depth so this stays ref-free.
  const createRenderDesignNodeInputSchema = (
    depth: number
  ): z.ZodType<RenderDesignNodeInput> =>
    z.object({
      children:
        depth < maxRenderDesignSchemaDepth
          ? z.array(createRenderDesignNodeInputSchema(depth + 1)).optional()
          : z.array(z.unknown()).max(0).optional(),
      height: z.number().optional(),
      props: z.record(z.string(), z.unknown()).optional(),
      type: renderDesignNodeTypeSchema,
      width: z.number().optional(),
      x: z.number().optional(),
      y: z.number().optional(),
    }) as z.ZodType<RenderDesignNodeInput>
  const renderDesignNodeInputSchema = createRenderDesignNodeInputSchema(0)
  const designIntentSchema = z.object({
    audience: z.string().min(2).max(120),
    contentHierarchy: z.array(z.string().min(1).max(120)).min(1).max(4),
    focalPoint: z.string().min(2).max(160),
    layoutStrategy: z.enum([
      "asymmetric",
      "centered",
      "editorial",
      "grid",
      "image-led",
      "split",
      "typographic",
    ]),
    primaryMessage: z.string().min(1).max(240),
    purpose: z.string().min(2).max(160),
    tone: z.array(z.string().min(1).max(40)).min(1).max(3),
  })
  const designQualityIssueSchema = z.object({
    code: z.string(),
    message: z.string(),
    nodePath: z.string().optional(),
    principle: z.enum(DESIGN_PRINCIPLES),
    severity: z.enum(["error", "warning"]),
  })
  const designQualityReportSchema = z.object({
    issues: z.array(designQualityIssueSchema),
    metrics: z.object({
      colorCount: z.number(),
      contentHeightRatio: z.number(),
      contentWidthRatio: z.number(),
      fontFamilyCount: z.number(),
      largestFontSize: z.number(),
      nodeCount: z.number(),
      smallestFontSize: z.number(),
      textNodeCount: z.number(),
    }),
    passed: z.boolean(),
    principles: z.array(z.enum(DESIGN_PRINCIPLES)),
    profile: z.literal("social-post"),
    score: z.number().min(0).max(100),
  })
  const designQualityInputSchema = {
    intent: designIntentSchema,
    root: renderDesignNodeInputSchema,
  }
  const renderDesignOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean().optional(),
    canUndoBefore: z.boolean().optional(),
    createdNodeIds: z.array(z.string()).optional(),
    nodeCount: z.number().optional(),
    parentId: z.string().optional(),
    qualityReport: designQualityReportSchema.optional(),
    rootNodeId: z.string().optional(),
    sceneVersionAfter: z.number().optional(),
    sceneVersionBefore: z.number().optional(),
    selectedIds: z.array(z.string()).optional(),
    success: z.boolean().optional(),
  }
  const undoOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean(),
    canUndoBefore: z.boolean(),
    undoPerformed: z.boolean(),
  }
  const creativeCoreToolNameSchema = z.enum([
    "render",
    "set_fill",
    "set_stroke",
    "set_text",
    "set_text_properties",
    "set_font",
    "set_text_resize",
    "set_blend",
    "set_effects",
    "set_image_fill",
    "import_svg",
    "insert_icon",
    "fetch_icons",
    "search_icons",
    "list_fonts",
    "list_available_fonts",
    "export_image",
    "analyze_colors",
    "analyze_typography",
    "analyze_spacing",
  ])
  const coreToolOutputSchema = {
    ...readToolOutputSchema,
    canUndoAfter: z.boolean().optional(),
    canUndoBefore: z.boolean().optional(),
    mutates: z.boolean().optional(),
    result: z.unknown().optional(),
    sceneVersionAfter: z.number().optional(),
    sceneVersionBefore: z.number().optional(),
    success: z.boolean().optional(),
    toolName: z.string().optional(),
  }
  const coreArgsSchema = z.record(z.string(), z.unknown())
  const blendModeSchema = z.enum([
    "NORMAL",
    "DARKEN",
    "MULTIPLY",
    "COLOR_BURN",
    "LIGHTEN",
    "SCREEN",
    "COLOR_DODGE",
    "OVERLAY",
    "SOFT_LIGHT",
    "HARD_LIGHT",
    "DIFFERENCE",
    "EXCLUSION",
    "HUE",
    "SATURATION",
    "COLOR",
    "LUMINOSITY",
  ])
  const effectTypeSchema = z.enum([
    "DROP_SHADOW",
    "INNER_SHADOW",
    "FOREGROUND_BLUR",
    "BACKGROUND_BLUR",
  ])
  const textResizeSchema = z.enum([
    "NONE",
    "WIDTH_AND_HEIGHT",
    "HEIGHT",
    "TRUNCATE",
  ])
  const expectedSceneVersionSchema = z.number().int().nonnegative().optional()
  const setImageFillFromAssetInputSchema =
    SetImageFillFromAssetInputSchema.extend({
      expectedSceneVersion: expectedSceneVersionSchema,
    })
  const importSvgFromAssetInputSchema = ImportSvgFromAssetInputSchema.extend({
    expectedSceneVersion: expectedSceneVersionSchema,
  })
  const forwardCoreTool = (
    toolName: z.infer<typeof creativeCoreToolNameSchema>,
    args: Record<string, unknown> = {},
    expectedSceneVersion?: number
  ) =>
    forwardReadTool(sessions, "agent.core_tool", {
      args,
      expectedSceneVersion,
      toolName,
    }).then(async (result) => {
      if (toolName !== "export_image") {
        return result
      }

      if (typeof args.path !== "string") {
        return withImageContent(result, true)
      }

      try {
        return await writeExportImagePath(result, args.path)
      } catch (error) {
        return errorToolResult(
          BridgeErrorCode.InvalidRequest,
          error instanceof Error ? error.message : String(error)
        )
      }
    })
  const registerCoreTool = (
    toolName: z.infer<typeof creativeCoreToolNameSchema>,
    description: string,
    inputSchema: Record<string, z.ZodType> = {}
  ) => {
    server.registerTool(
      toolName,
      {
        description,
        inputSchema: {
          ...inputSchema,
          expectedSceneVersion: expectedSceneVersionSchema,
        },
        outputSchema: coreToolOutputSchema,
      },
      async (args) => {
        const { expectedSceneVersion, ...coreArgs } = args as Record<
          string,
          unknown
        > & { expectedSceneVersion?: number }
        return forwardCoreTool(toolName, coreArgs, expectedSceneVersion)
      }
    )
  }

  server.registerTool(
    "list_pages",
    {
      description:
        "List available editor pages and identify the active page without mutating editor state.",
      outputSchema: readToolOutputSchema,
    },
    async () => forwardReadTool(sessions, "agent.list_pages")
  )

  server.registerTool(
    "get_node",
    {
      description:
        "Return read-only details for one editor scene node by id, including image asset hashes that can be opened with get_image.",
      inputSchema: {
        id: z.string().min(1),
      },
      outputSchema: readToolOutputSchema,
    },
    async ({ id }) => forwardReadTool(sessions, "agent.get_node", { id })
  )

  server.registerTool(
    "get_image",
    {
      description:
        "Return an embedded design image as viewable MCP image content using an imageHash reported by get_node, describe_selection, or describe_scene.",
      inputSchema: {
        hash: z.string().min(1),
      },
      outputSchema: readToolOutputSchema,
    },
    async ({ hash }) =>
      withImageContent(
        await forwardReadTool(sessions, "agent.get_image", { hash })
      )
  )

  server.registerTool(
    "describe_selection",
    {
      description: "Return read-only details for the current editor selection.",
      outputSchema: readToolOutputSchema,
    },
    async () => forwardReadTool(sessions, "agent.describe_selection")
  )

  server.registerTool(
    "describe_scene",
    {
      description:
        "Summarize the current page scene tree, node counts, and selection without mutating editor state.",
      inputSchema: z
        .object({
          maxDepth: z.number().int().positive().max(20).optional(),
          maxNodes: z.number().int().positive().max(2_000).optional(),
        })
        .optional(),
      outputSchema: readToolOutputSchema,
    },
    async (params = {}) =>
      forwardReadTool(sessions, "agent.describe_scene", params)
  )

  server.registerTool(
    "set_node_props",
    {
      description:
        "Mutate one or more node properties in the connected editor.",
      inputSchema: {
        expectedSceneVersion: expectedSceneVersionSchema,
        ids: z.array(z.string().min(1)).optional(),
        props: z.record(z.string(), z.unknown()),
      },
      outputSchema: setNodePropsOutputSchema,
    },
    async (args: {
      expectedSceneVersion?: number
      ids?: string[]
      props: Record<string, unknown>
    }) => forwardReadTool(sessions, "agent.set_node_props", args)
  )

  server.registerTool(
    "batch_update",
    {
      description:
        "Apply multiple validated node property updates in one undoable editor transaction.",
      inputSchema: {
        expectedSceneVersion: expectedSceneVersionSchema,
        operations: z
          .array(
            z.object({
              id: z.string().min(1),
              props: z.record(z.string(), z.unknown()),
            })
          )
          .min(1),
      },
      outputSchema: batchUpdateOutputSchema,
    },
    async (args: {
      expectedSceneVersion?: number
      operations: Array<{ id: string; props: Record<string, unknown> }>
    }) => forwardReadTool(sessions, "agent.batch_update", args)
  )

  server.registerTool(
    "create_node",
    {
      description:
        "Create one basic design node in the connected editor and select it.",
      inputSchema: {
        expectedSceneVersion: expectedSceneVersionSchema,
        height: z.number().optional(),
        parentId: z.string().min(1).optional(),
        props: z.record(z.string(), z.unknown()).optional(),
        type: z.enum([
          "FRAME",
          "RECTANGLE",
          "ELLIPSE",
          "LINE",
          "POLYGON",
          "STAR",
          "TEXT",
        ]),
        width: z.number().optional(),
        x: z.number().optional(),
        y: z.number().optional(),
      },
      outputSchema: createNodeOutputSchema,
    },
    async (args: {
      expectedSceneVersion?: number
      height?: number
      parentId?: string
      props?: Record<string, unknown>
      type:
        "FRAME" | "RECTANGLE" | "ELLIPSE" | "LINE" | "POLYGON" | "STAR" | "TEXT"
      width?: number
      x?: number
      y?: number
    }) => forwardReadTool(sessions, "agent.create_node", args)
  )

  server.registerTool(
    "delete_node",
    {
      description:
        "Delete one or more explicit node ids from the connected editor.",
      inputSchema: {
        expectedSceneVersion: expectedSceneVersionSchema,
        ids: z.array(z.string().min(1)).min(1),
      },
      outputSchema: deleteNodeOutputSchema,
    },
    async (args: { expectedSceneVersion?: number; ids: string[] }) =>
      forwardReadTool(sessions, "agent.delete_node", args)
  )

  server.registerTool(
    "validate_design",
    {
      description:
        "Validate a planned 1080 by 1080 social-post design against built-in hierarchy, typography, spacing, contrast, balance, containment, and color-discipline rules without mutating the canvas.",
      inputSchema: designQualityInputSchema,
      outputSchema: designQualityReportSchema,
    },
    async (args: { intent: DesignIntent; root: RenderDesignNodeInput }) =>
      toToolResult(validateSocialPostDesign(args.root, args.intent))
  )

  server.registerTool(
    "render_design",
    {
      description:
        "Render a 1080 by 1080 social-post design into the connected editor as one undoable transaction. The same built-in design-quality gate used by validate_design runs before any mutation.",
      inputSchema: {
        expectedSceneVersion: expectedSceneVersionSchema,
        intent: designIntentSchema,
        parentId: z.string().min(1).optional(),
        placement: z.enum(["append-right", "explicit"]).optional(),
        root: renderDesignNodeInputSchema,
      },
      outputSchema: renderDesignOutputSchema,
    },
    async (args: {
      expectedSceneVersion?: number
      intent: DesignIntent
      parentId?: string
      placement?: "append-right" | "explicit"
      root: RenderDesignNodeInput
    }) => {
      const qualityReport = validateSocialPostDesign(args.root, args.intent)
      if (!qualityReport.passed) {
        return designQualityFailure(qualityReport)
      }

      const result = await forwardReadTool(sessions, "agent.render_design", {
        expectedSceneVersion: args.expectedSceneVersion,
        parentId: args.parentId,
        placement: args.placement,
        root: args.root,
      })
      if (result.structuredContent.success !== true) {
        return result
      }

      return toToolResult({
        ...result.structuredContent,
        qualityReport,
      })
    }
  )

  server.registerTool(
    "run_core_tool",
    {
      description:
        "Run one allow-listed Open Pencil creative core tool by name. Prefer the dedicated wrappers when available.",
      inputSchema: {
        args: coreArgsSchema.optional(),
        expectedSceneVersion: expectedSceneVersionSchema,
        toolName: creativeCoreToolNameSchema,
      },
      outputSchema: coreToolOutputSchema,
    },
    async (args: {
      args?: Record<string, unknown>
      expectedSceneVersion?: number
      toolName: z.infer<typeof creativeCoreToolNameSchema>
    }) =>
      forwardCoreTool(args.toolName, args.args ?? {}, args.expectedSceneVersion)
  )

  registerCoreTool(
    "render",
    "Render Open Pencil JSX into editable design nodes on the current page.",
    {
      insert_index: z.number().optional(),
      jsx: z.string().min(1),
      parent_id: z.string().min(1).optional(),
      replace_id: z.string().min(1).optional(),
      x: z.number().optional(),
      y: z.number().optional(),
    }
  )
  registerCoreTool(
    "set_fill",
    "Set a solid or two-color linear gradient fill on a node.",
    {
      color: z.string().min(1),
      color_end: z.string().min(1).optional(),
      gradient: z
        .enum(["top-bottom", "bottom-top", "left-right", "right-left"])
        .optional(),
      id: z.string().min(1),
    }
  )
  registerCoreTool("set_stroke", "Set the stroke/border of a node.", {
    align: z.enum(["INSIDE", "CENTER", "OUTSIDE"]).optional(),
    color: z.string().min(1),
    id: z.string().min(1),
    weight: z.number().positive().optional(),
  })
  registerCoreTool("set_text", "Set text content on a text node.", {
    id: z.string().min(1),
    text: z.string(),
  })
  registerCoreTool(
    "set_text_properties",
    "Set text alignment, resize, direction, and decoration properties.",
    {
      align_horizontal: z
        .enum(["LEFT", "CENTER", "RIGHT", "JUSTIFIED"])
        .optional(),
      align_vertical: z.enum(["TOP", "CENTER", "BOTTOM"]).optional(),
      auto_resize: textResizeSchema.optional(),
      direction: z.enum(["AUTO", "LTR", "RTL"]).optional(),
      id: z.string().min(1),
      text_decoration: z
        .enum(["NONE", "UNDERLINE", "STRIKETHROUGH"])
        .optional(),
    }
  )
  registerCoreTool("set_font", "Set font family, size, or style on text.", {
    family: z.string().min(1).optional(),
    id: z.string().min(1),
    size: z.number().positive().optional(),
    style: z.string().min(1).optional(),
  })
  registerCoreTool("set_text_resize", "Set text auto-resize behavior.", {
    id: z.string().min(1),
    mode: textResizeSchema,
  })
  registerCoreTool("set_blend", "Set a node blend mode.", {
    id: z.string().min(1),
    mode: blendModeSchema,
  })
  registerCoreTool(
    "set_effects",
    "Append a drop shadow, inner shadow, foreground blur, or background blur to a node.",
    {
      color: z.string().min(1).optional(),
      id: z.string().min(1),
      offset_x: z.number().optional(),
      offset_y: z.number().optional(),
      radius: z.number().nonnegative().optional(),
      spread: z.number().optional(),
      type: effectTypeSchema,
    }
  )
  registerCoreTool(
    "set_image_fill",
    "Set an image fill on a node from base64 image bytes.",
    {
      id: z.string().min(1),
      image_data: z.string().min(1),
      scale_mode: z.enum(["FILL", "FIT", "CROP", "TILE"]).optional(),
    }
  )
  server.registerTool(
    "set_image_fill_from_asset",
    {
      description:
        "Set a node image fill from a validated Designer asset ID. Use this for user uploads and images imported through import_pexels_image; never pass image bytes or arbitrary URLs.",
      inputSchema: setImageFillFromAssetInputSchema.shape,
      outputSchema: {
        ...coreToolOutputSchema,
        assetId: z.string().optional(),
        imageHash: z.string().optional(),
        noOp: z.boolean().optional(),
        scaleMode: z.enum(["FILL", "FIT", "CROP", "TILE"]).optional(),
      },
    },
    async (args) => {
      const parsed = setImageFillFromAssetInputSchema.parse(args)
      const result = await forwardReadTool(
        sessions,
        "agent.set_image_fill_from_asset",
        parsed
      )
      if (result.structuredContent.success !== true) {
        return result
      }

      return toToolResult({
        ...result.structuredContent,
        assetId: parsed.asset_id,
      })
    }
  )
  server.registerTool(
    "import_svg_from_asset",
    {
      description:
        "Import a validated private Designer vector asset as editable path nodes. Use the asset ID returned by generate_vector_artwork; never pass raw SVG or an arbitrary URL.",
      inputSchema: importSvgFromAssetInputSchema.shape,
      outputSchema: {
        ...coreToolOutputSchema,
        assetId: z.string().optional(),
      },
    },
    async (args) => {
      const parsed = importSvgFromAssetInputSchema.parse(args)
      const result = await forwardReadTool(
        sessions,
        "agent.import_svg_from_asset",
        parsed
      )
      if (result.structuredContent.success !== true) {
        return result
      }

      return toToolResult({
        ...result.structuredContent,
        assetId: parsed.asset_id,
      })
    }
  )
  registerCoreTool("import_svg", "Import raw SVG markup as editable vectors.", {
    color: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    parent_id: z.string().min(1).optional(),
    svg: z.string().min(1),
    x: z.number().optional(),
    y: z.number().optional(),
  })
  registerCoreTool(
    "insert_icon",
    "Insert one or more Iconify vector icons onto the canvas.",
    {
      color: z.string().min(1).optional(),
      name: z.string().min(1).optional(),
      names: z.array(z.string().min(1)).optional(),
      parent_id: z.string().min(1).optional(),
      size: z.number().positive().optional(),
    }
  )
  registerCoreTool(
    "fetch_icons",
    "Pre-fetch Iconify icons into cache before inserting them.",
    {
      names: z.array(z.string().min(1)).min(1),
      size: z.number().positive().optional(),
    }
  )
  registerCoreTool("search_icons", "Search Iconify icons by keyword.", {
    limit: z.number().positive().optional(),
    prefix: z.string().min(1).optional(),
    queries: z.array(z.string().min(1)).min(1),
  })
  registerCoreTool(
    "list_fonts",
    "List font families used on the current page.",
    {
      family: z.string().min(1).optional(),
    }
  )
  registerCoreTool(
    "list_available_fonts",
    "List font families available to the connected editor host.",
    {
      family: z.string().min(1).optional(),
    }
  )
  registerCoreTool(
    "export_image",
    "Export current page nodes as a directly viewable PNG, JPG, or WEBP MCP image for visual QA.",
    {
      format: z.enum(["PNG", "JPG", "WEBP"]).optional(),
      ids: z.array(z.string().min(1)).optional(),
      path: z.string().min(1).optional(),
      scale: z.number().min(0.1).max(4).optional(),
    }
  )
  registerCoreTool(
    "analyze_colors",
    "Analyze current page color usage and similar-color clusters.",
    {
      limit: z.number().positive().optional(),
      show_similar: z.boolean().optional(),
      threshold: z.number().min(0).max(50).optional(),
    }
  )
  registerCoreTool(
    "analyze_typography",
    "Analyze current page typography styles, families, sizes, and weights.",
    {
      group_by: z.enum(["family", "size", "weight"]).optional(),
      limit: z.number().positive().optional(),
    }
  )
  registerCoreTool(
    "analyze_spacing",
    "Analyze gap and padding values against a spacing grid.",
    {
      grid: z.number().positive().optional(),
    }
  )

  server.registerTool(
    "undo_agent_action",
    {
      description: "Undo the last agent-initiated mutation if available.",
      outputSchema: undoOutputSchema,
    },
    async () => forwardReadTool(sessions, "agent.undo_agent_action")
  )

  return tools
}

export function getAgentMcpToolDefinition(
  name: AgentMcpToolName
): AgentMcpToolDefinition {
  const definition = createAgentMcpToolCatalog().find(
    (candidate) => candidate.name === name
  )
  if (!definition) {
    throw new Error(`Unknown Agent MCP tool: ${name}`)
  }
  return definition
}

export function createAgentMcpServer(options: AgentMcpServerOptions = {}) {
  const server = new McpServer({
    name: AGENT_MCP_SERVER_NAME,
    version: AGENT_MCP_PROTOCOL_VERSION,
  })

  for (const definition of createAgentMcpToolCatalog(options)) {
    server.registerTool(
      definition.name,
      {
        annotations: definition.annotations,
        description: definition.description,
        ...(definition.inputSchema
          ? { inputSchema: definition.inputSchema }
          : {}),
        outputSchema: definition.outputSchema,
      },
      definition.handler
    )
  }

  return server
}
