import { describe, expect, it, vi } from "vitest"

import { createAzureBearerFetch, getAzureFoundryAuth } from "./azure-foundry"

describe("Azure Foundry authentication", () => {
  it("adds a fresh Entra bearer token to every request", async () => {
    const tokenProvider = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce("token-one")
      .mockResolvedValueOnce("token-two")
    const authorizationHeaders: string[] = []
    const fetchImpl = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        authorizationHeaders.push(
          new Headers(init?.headers).get("authorization") ?? ""
        )
        return new Response(null, { status: 204 })
      }
    )
    const azureFetch = createAzureBearerFetch(tokenProvider, fetchImpl)

    await azureFetch("https://foundry.test/openai/v1/responses")
    await azureFetch("https://foundry.test/openai/v1/responses")

    expect(authorizationHeaders).toEqual([
      "Bearer token-one",
      "Bearer token-two",
    ])
  })

  it("uses an Azure API key when one is configured", () => {
    expect(getAzureFoundryAuth({ apiKey: " secret " })).toEqual({
      apiKey: "secret",
      headers: { "api-key": "secret" },
    })
  })

  it("requires either an API key or an Entra token provider", () => {
    expect(() => getAzureFoundryAuth({})).toThrow(
      "Azure Foundry requires AZURE_OPENAI_API_KEY"
    )
  })
})
