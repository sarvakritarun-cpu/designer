import { afterEach, describe, expect, it, vi } from "vitest"

import { oauthProtectedResourceResponse } from "./oauth-metadata"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("MCP OAuth protected-resource metadata", () => {
  it("publishes the permanent MCP resource and authorization issuer", async () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://designer.sarvakrit.com")
    vi.stubEnv("MCP_PUBLIC_URL", "https://designer.sarvakrit.com/mcp")

    const response = oauthProtectedResourceResponse()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      authorization_servers: ["https://designer.sarvakrit.com/api/auth"],
      bearer_methods_supported: ["header"],
      resource: "https://designer.sarvakrit.com/mcp",
      scopes_supported: [
        "openid",
        "offline_access",
        "designer:read",
        "designer:write",
      ],
    })
  })
})
