const LOCAL_DESIGNER_MCP_URL = "http://127.0.0.1:7631/mcp"
const PRODUCTION_DESIGNER_MCP_URL = "https://mcp.designer.sarvakrit.com/mcp"
const DEFAULT_AZURE_FOUNDRY_BASE_URL =
  "https://sarvakritarun-9498-resource.services.ai.azure.com/openai/v1"
const DEFAULT_AGENT_MODEL_DEPLOYMENT = "gpt-5.5"
const DEFAULT_RECRAFT_VECTOR_MODEL = "recraftv4_1_pro_vector"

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

export function getAzureFoundryBaseUrl(
  env: Record<string, string | undefined> = process.env
) {
  const configuredUrl = env.OPENAI_BASE_URL?.trim()
  return configuredUrl || DEFAULT_AZURE_FOUNDRY_BASE_URL
}

export function getAgentModelDeployment(
  env: Record<string, string | undefined> = process.env
) {
  const configuredDeployment = env.AZURE_AI_DEPLOYMENT?.trim()
  return configuredDeployment || DEFAULT_AGENT_MODEL_DEPLOYMENT
}

export function getAzureFoundryApiKey(
  env: Record<string, string | undefined> = process.env
) {
  return env.AZURE_OPENAI_API_KEY?.trim() || env.OPENAI_API_KEY?.trim()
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
