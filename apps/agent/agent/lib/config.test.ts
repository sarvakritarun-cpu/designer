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

  it("uses a configured MCP endpoint", () => {
    expect(
      getDesignerMcpUrl({ DESIGNER_MCP_URL: " http://mcp.test/mcp " })
    ).toBe("http://mcp.test/mcp")
  })
})

describe("Recraft vector configuration", () => {
  it("is opt-in and fixed to one generation per turn", () => {
    expect(areDesignerVectorToolsEnabled({})).toBe(false)
    expect(
      areDesignerVectorToolsEnabled({ DESIGNER_VECTOR_TOOLS_ENABLED: "true" })
    ).toBe(true)
    expect(getMaxVectorGenerationsPerTurn({})).toBe(1)
    expect(
      getMaxVectorGenerationsPerTurn({
        DESIGNER_MAX_VECTOR_GENERATIONS_PER_TURN: "5",
      })
    ).toBe(1)
  })

  it("uses the approved Recraft vector model", () => {
    expect(getRecraftVectorModel({})).toBe("recraftv4_1_pro_vector")
    expect(() =>
      getRecraftVectorModel({ RECRAFT_VECTOR_MODEL: "another-model" })
    ).toThrow(/recraftv4_1_pro_vector/)
  })

  it("fails fast when vector tools are enabled without Recraft credentials", () => {
    expect(() =>
      validateDesignerVectorToolConfiguration({
        DESIGNER_VECTOR_TOOLS_ENABLED: "true",
      })
    ).toThrow(/RECRAFT_API_KEY is not configured/)
    expect(() =>
      validateDesignerVectorToolConfiguration({
        DESIGNER_VECTOR_TOOLS_ENABLED: "true",
        RECRAFT_API_KEY: "   ",
      })
    ).toThrow(/RECRAFT_API_KEY is not configured/)
  })

  it("accepts disabled tools or a complete Recraft configuration", () => {
    expect(() => validateDesignerVectorToolConfiguration({})).not.toThrow()
    expect(() =>
      validateDesignerVectorToolConfiguration({
        DESIGNER_VECTOR_TOOLS_ENABLED: "true",
        RECRAFT_API_KEY: "test-key",
        RECRAFT_VECTOR_MODEL: "recraftv4_1_pro_vector",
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
