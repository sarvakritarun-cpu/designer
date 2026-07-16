import { describe, expect, it } from "vitest"

import {
  getAgentModelDeployment,
  getAzureFoundryBaseUrl,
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
  it("uses the Designer Kimi deployment by default", () => {
    expect(getAzureFoundryBaseUrl({})).toBe(
      "https://sarvakritarun-0891-resource.services.ai.azure.com/openai/v1"
    )
    expect(getAgentModelDeployment({})).toBe("Kimi-K2.6")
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
})
