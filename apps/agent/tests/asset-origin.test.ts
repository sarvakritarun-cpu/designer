import { describe, expect, it } from "vitest"

import { isAllowedAssetRequest } from "../agent/lib/assets/origin"

describe("asset route origin checks", () => {
  const env: NodeJS.ProcessEnv = {
    DESIGNER_ALLOWED_ORIGINS:
      "https://designer.example.com,https://designer-*.vercel.app",
    NODE_ENV: "test",
  }

  it("allows the configured Designer origin", () => {
    const request = new Request(
      "https://agent.example.com/api/assets/finalize",
      {
        headers: {
          origin: "https://designer.example.com",
          "sec-fetch-site": "same-site",
        },
      }
    )
    expect(isAllowedAssetRequest(request, env)).toBe(true)
  })

  it("rejects unconfigured and explicitly cross-site browser requests", () => {
    const unconfigured = new Request("https://agent.example.com/api/assets", {
      headers: { origin: "https://evil.example" },
    })
    const crossSite = new Request("https://agent.example.com/api/assets", {
      headers: {
        origin: "https://designer.example.com",
        "sec-fetch-site": "cross-site",
      },
    })

    expect(isAllowedAssetRequest(unconfigured, env)).toBe(false)
    expect(isAllowedAssetRequest(crossSite, env)).toBe(false)
  })

  it("supports only the configured Vercel preview hostname pattern", () => {
    const preview = new Request("https://agent.example.com/api/assets", {
      headers: { origin: "https://designer-feature-123.vercel.app" },
    })
    const deceptive = new Request("https://agent.example.com/api/assets", {
      headers: {
        origin: "https://designer-feature-123.vercel.app.evil.example",
      },
    })

    expect(isAllowedAssetRequest(preview, env)).toBe(true)
    expect(isAllowedAssetRequest(deceptive, env)).toBe(false)
  })

  it("allows the current Vercel deployment URL without an origin override", () => {
    const request = new Request("https://agent.example.com/api/assets", {
      headers: { origin: "https://designer-agent-abc.vercel.app" },
    })

    expect(
      isAllowedAssetRequest(request, {
        NODE_ENV: "test",
        VERCEL_URL: "designer-agent-abc.vercel.app",
      })
    ).toBe(true)
  })
})
