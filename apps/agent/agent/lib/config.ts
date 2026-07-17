const DEFAULT_DESIGNER_MCP_URL = "http://127.0.0.1:7631/mcp"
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
  return configuredUrl || DEFAULT_DESIGNER_MCP_URL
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

export function areDesignerMediaToolsEnabled(
  env: Record<string, string | undefined> = process.env
) {
  return env.DESIGNER_MEDIA_TOOLS_ENABLED?.trim().toLowerCase() === "true"
}

export function areDesignerVectorToolsEnabled(
  env: Record<string, string | undefined> = process.env
) {
  return env.DESIGNER_VECTOR_TOOLS_ENABLED?.trim().toLowerCase() === "true"
}

export function validateDesignerVectorToolConfiguration(
  env: Record<string, string | undefined> = process.env
) {
  if (!areDesignerVectorToolsEnabled(env)) return

  if (!env.RECRAFT_API_KEY?.trim()) {
    throw new Error(
      "DESIGNER_VECTOR_TOOLS_ENABLED is true, but RECRAFT_API_KEY is not configured."
    )
  }

  getRecraftVectorModel(env)
}

export function getRecraftVectorModel(
  env: Record<string, string | undefined> = process.env
) {
  const configuredModel = env.RECRAFT_VECTOR_MODEL?.trim()
  if (configuredModel && configuredModel !== DEFAULT_RECRAFT_VECTOR_MODEL) {
    throw new Error(
      `RECRAFT_VECTOR_MODEL must be ${DEFAULT_RECRAFT_VECTOR_MODEL}.`
    )
  }
  return DEFAULT_RECRAFT_VECTOR_MODEL
}

export function getMaxVectorGenerationsPerTurn(
  env: Record<string, string | undefined> = process.env
) {
  const configured = Number(env.DESIGNER_MAX_VECTOR_GENERATIONS_PER_TURN)
  return Number.isInteger(configured) && configured === 1 ? configured : 1
}
