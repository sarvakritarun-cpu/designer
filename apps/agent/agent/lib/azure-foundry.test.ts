import { describe, expect, it, vi } from "vitest"

import { getAzureFoundryAuth } from "./azure-foundry"

describe("Azure Foundry authentication", () => {
  it("uses an Azure API key when one is configured", () => {
    expect(getAzureFoundryAuth(" secret ")).toEqual({
      apiKey: "secret",
      headers: { "api-key": "secret" },
    })
  })

  it("uses Entra bearer tokens when requested", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("ok"))
    const auth = getAzureFoundryAuth(
      " ignored-key ",
      {
        AZURE_FOUNDRY_AUTH_MODE: "entra",
      },
      {
        async getToken(scope) {
          expect(scope).toBe("https://ai.azure.com/.default")
          return { token: "entra-token" }
        },
      }
    )

    expect(auth.fetch).toBeDefined()
    await auth.fetch?.("https://foundry.test/openai/v1/responses", {
      headers: {
        Authorization: "Bearer placeholder",
        "api-key": "ignored-key",
      },
      method: "POST",
    })

    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers)
    expect(headers.get("authorization")).toBe("Bearer entra-token")
    expect(headers.get("api-key")).toBeNull()
    fetchMock.mockRestore()
  })

  it("requires an API key", () => {
    expect(() => getAzureFoundryAuth()).toThrow(
      "Azure Foundry requires AZURE_OPENAI_API_KEY, OPENAI_API_KEY, or AZURE_FOUNDRY_AUTH_MODE=entra."
    )
  })
})
