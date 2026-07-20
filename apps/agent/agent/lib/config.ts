import { DesignerModelIdSchema } from "@workspace/agent-contracts"

const LOCAL_DESIGNER_MCP_URL = "http://127.0.0.1:7631/mcp"
const PRODUCTION_DESIGNER_MCP_URL =
  "https://designer-agent-mcp.sarvakrit-arun.workers.dev/mcp"
const DEFAULT_RECRAFT_VECTOR_MODEL = "recraftv4_1_pro_vector"
const FALLBACK_DESIGNER_MODEL_ID = "moonshotai/kimi-k3"

export function getDesignerModelId(
  env: Record<string, string | undefined> = process.env
) {
  const modelId = env.AI_GATEWAY_MODEL?.trim() || FALLBACK_DESIGNER_MODEL_ID
  if (modelId !== FALLBACK_DESIGNER_MODEL_ID) {
    throw new Error(
      `Unsupported AI_GATEWAY_MODEL "${modelId}". Expected "${FALLBACK_DESIGNER_MODEL_ID}".`
    )
  }

  return modelId
}

export const DESIGNER_MODEL_ID =
  DesignerModelIdSchema.parse(getDesignerModelId())
export const DESIGNER_MODEL_CONTEXT_WINDOW_TOKENS = 1_000_000
export const DESIGNER_MODEL_PROVIDER_OPTIONS = {
  gateway: {
    only: ["moonshotai", "novita"],
    tags: ["designer", "eve"],
  },
} satisfies Record<string, Record<string, unknown>>

/**
 * The design MVP should complete a requested canvas operation without Eve
 * pausing for a fresh token-budget approval window. Product-level cost limits
 * can be reintroduced later without surfacing as repeated canvas approvals.
 */
export const DESIGN_AGENT_LIMITS = {
  maxInputTokensPerSession: false,
  maxOutputTokensPerSession: false,
} as const

export function getDesignerMcpUrl(
  env: Record<string, string | undefined> = process.env
) {
  const configuredUrl = env.DESIGNER_MCP_URL?.trim()
  if (configuredUrl) return configuredUrl

  if (env.VERCEL || env.NODE_ENV === "production") {
    return PRODUCTION_DESIGNER_MCP_URL
  }

  return LOCAL_DESIGNER_MCP_URL
}

export function areDesignerVectorToolsEnabled(
  env: Record<string, string | undefined> = process.env
) {
  return Boolean(env.RECRAFT_API_KEY?.trim())
}

export function validateDesignerVectorToolConfiguration(
  env: Record<string, string | undefined> = process.env
) {
  if (!areDesignerVectorToolsEnabled(env)) return

  return DEFAULT_RECRAFT_VECTOR_MODEL
}

export function getRecraftVectorModel() {
  return DEFAULT_RECRAFT_VECTOR_MODEL
}

export function getMaxVectorGenerationsPerTurn() {
  return 1
}
