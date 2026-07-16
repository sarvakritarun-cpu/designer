import { describe, expect, it } from "vitest"

import { getAzureFoundryAuth } from "./azure-foundry"

describe("Azure Foundry authentication", () => {
  it("uses an Azure API key when one is configured", () => {
    expect(getAzureFoundryAuth(" secret ")).toEqual({
      apiKey: "secret",
      headers: { "api-key": "secret" },
    })
  })

  it("requires an API key", () => {
    expect(() => getAzureFoundryAuth()).toThrow(
      "Azure Foundry requires AZURE_OPENAI_API_KEY"
    )
  })
})
