import { describe, expect, it } from "vitest"

import {
  areDesignerVectorToolsEnabled,
  DESIGN_AGENT_LIMITS,
  getAgentModelDeployment,
  getAzureFoundryApiKey,
  getAzureFoundryBaseUrl,
  getDesignerMcpUrl,
  getMaxVectorGenerationsPerTurn,
  getRecraftVectorModel,
  validateDesignerVectorToolConfiguration,
} from "./config"

describe("getDesignerMcpUrl", () => {
  it("uses the local MCP endpoint by default", () => {
    expect(getDesignerMcpUrl({})).toBe("http://127.0.0.1:7631/mcp")
  })

  it("uses the production MCP endpoint on Vercel", () => {
    expect(getDesignerMcpUrl({ VERCEL: "1" })).toBe(
      "https://mcp.designer.sarvakrit.com/mcp"
    )
  })

  it("uses a configured MCP endpoint", () => {
    expect(
      getDesignerMcpUrl({ DESIGNER_MCP_URL: " http://mcp.test/mcp " })
    ).toBe("http://mcp.test/mcp")
  })
})

describe("Recraft vector configuration", () => {
  it("is enabled by Recraft credentials and fixed to one generation per turn", () => {
    expect(areDesignerVectorToolsEnabled({})).toBe(false)
    expect(areDesignerVectorToolsEnabled({ RECRAFT_API_KEY: "test-key" })).toBe(
      true
    )
    expect(getMaxVectorGenerationsPerTurn()).toBe(1)
  })

  it("uses the approved Recraft vector model without an env knob", () => {
    expect(getRecraftVectorModel()).toBe("recraftv4_1_pro_vector")
  })

  it("accepts absent or configured Recraft credentials", () => {
    expect(() => validateDesignerVectorToolConfiguration({})).not.toThrow()
    expect(() =>
      validateDesignerVectorToolConfiguration({
        RECRAFT_API_KEY: "test-key",
      })
    ).not.toThrow()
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
