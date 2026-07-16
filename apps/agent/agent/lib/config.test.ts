import { describe, expect, it } from "vitest"

import {
  DESIGN_AGENT_LIMITS,
  getAgentModelDeployment,
  getAzureFoundryApiKey,
  getAzureFoundryBaseUrl,
  getAzureFoundryTokenScope,
  getDesignerMcpUrl,
} from "./config"

describe("getDesignerMcpUrl", () => {
  it("uses the local MCP endpoint by default", () => {
    expect(getDesignerMcpUrl({})).toBe("http://127.0.0.1:7631/mcp")
  })

  it("uses a configured MCP endpoint", () => {
    expect(
      getDesignerMcpUrl({ DESIGNER_MCP_URL: " http://mcp.test/mcp " })
    ).toBe("http://mcp.test/mcp")
  })
})

describe("Azure Foundry model configuration", () => {
  it("does not interrupt design generation with token continuation prompts", () => {
    expect(DESIGN_AGENT_LIMITS).toEqual({
      maxInputTokensPerSession: false,
      maxOutputTokensPerSession: false,
    })
  })

  it("uses the Designer gpt-5.5 Responses deployment by default", () => {
    expect(getAzureFoundryBaseUrl({})).toBe(
      "https://sarvakritarun-9498-resource.services.ai.azure.com/openai/v1"
    )
    expect(getAgentModelDeployment({})).toBe("gpt-5.5")
    expect(getAzureFoundryTokenScope({})).toBe("https://ai.azure.com/.default")
  })

  it("uses configured Azure Foundry values", () => {
    expect(
      getAzureFoundryBaseUrl({
        OPENAI_BASE_URL: " https://foundry.test/openai/v1 ",
      })
    ).toBe("https://foundry.test/openai/v1")
    expect(
      getAgentModelDeployment({
        AZURE_AI_DEPLOYMENT: " custom-kimi ",
      })
    ).toBe("custom-kimi")
  })

  it("prefers the Azure-specific API key and supports OPENAI_API_KEY", () => {
    expect(
      getAzureFoundryApiKey({
        AZURE_OPENAI_API_KEY: " azure-key ",
        OPENAI_API_KEY: "openai-key",
      })
    ).toBe("azure-key")
    expect(getAzureFoundryApiKey({ OPENAI_API_KEY: " openai-key " })).toBe(
      "openai-key"
    )
    expect(getAzureFoundryApiKey({})).toBeUndefined()
  })
})
