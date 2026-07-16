const DEFAULT_DESIGNER_MCP_URL = "http://127.0.0.1:7631/mcp"
const DEFAULT_AZURE_FOUNDRY_BASE_URL =
  "https://sarvakritarun-9498-resource.services.ai.azure.com/openai/v1"
const DEFAULT_AGENT_MODEL_DEPLOYMENT = "gpt-5.5"
const DEFAULT_AZURE_TOKEN_SCOPE = "https://ai.azure.com/.default"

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

export function getAzureFoundryTokenScope(
  env: Record<string, string | undefined> = process.env
) {
  return env.AZURE_OPENAI_TOKEN_SCOPE?.trim() || DEFAULT_AZURE_TOKEN_SCOPE
}
