import { describe, expect, it } from "vitest"

import {
  areDesignerVectorToolsEnabled,
  DESIGNER_MODEL_CONTEXT_WINDOW_TOKENS,
  DESIGNER_MODEL_ID,
  DESIGNER_MODEL_PROVIDER_OPTIONS,
  DESIGN_AGENT_LIMITS,
  getDesignerMcpUrl,
  getDesignerModelId,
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
      "https://designer-agent-mcp.sarvakrit-arun.workers.dev/mcp"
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

describe("Vercel AI Gateway model configuration", () => {
  it("does not interrupt design generation with token continuation prompts", () => {
    expect(DESIGN_AGENT_LIMITS).toEqual({
      maxInputTokensPerSession: false,
      maxOutputTokensPerSession: false,
    })
  })

  it("uses the configured Kimi K3 Gateway model and context window", () => {
    expect(DESIGNER_MODEL_ID).toBe("moonshotai/kimi-k3")
    expect(getDesignerModelId({})).toBe("moonshotai/kimi-k3")
    expect(
      getDesignerModelId({ AI_GATEWAY_MODEL: " moonshotai/kimi-k3 " })
    ).toBe("moonshotai/kimi-k3")
    expect(DESIGNER_MODEL_CONTEXT_WINDOW_TOKENS).toBe(1_000_000)
    expect(DESIGNER_MODEL_PROVIDER_OPTIONS).toEqual({
      gateway: {
        only: ["moonshotai", "novita"],
        tags: ["designer", "eve"],
      },
    })
  })

  it("rejects a model that does not match the approved routing", () => {
    expect(() =>
      getDesignerModelId({ AI_GATEWAY_MODEL: "openai/gpt-5.4" })
    ).toThrow(/Unsupported AI_GATEWAY_MODEL/)
  })
})
