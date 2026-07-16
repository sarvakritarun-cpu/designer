const DEFAULT_DESIGNER_MCP_URL = "http://127.0.0.1:7631/mcp"

export function getDesignerMcpUrl(
  env: Record<string, string | undefined> = process.env
) {
  const configuredUrl = env.DESIGNER_MCP_URL?.trim()
  return configuredUrl || DEFAULT_DESIGNER_MCP_URL
}
