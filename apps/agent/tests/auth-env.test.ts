import { describe, expect, it } from "vitest"

import {
  getAuthBaseUrl,
  getAuthTrustedOrigins,
  getBetterAuthAdminUserIds,
  getMissingProductionAuthEnv,
  isGoogleAuthConfigured,
} from "../src/lib/auth-env"

describe("auth environment", () => {
  it("reports all required production auth variables when missing", () => {
    expect(getMissingProductionAuthEnv({})).toEqual([
      "DATABASE_URL",
      "DATABASE_DIRECT_URL or DATABASE_URL_UNPOOLED",
      "BETTER_AUTH_SECRET",
      "GOOGLE_CLIENT_ID",
      "GOOGLE_CLIENT_SECRET",
      "RESEND_API_KEY",
      "AUTH_EMAIL_FROM",
      "MCP_PUBLIC_URL",
      "PARTYKIT_TICKET_SIGNING_KEY_CURRENT",
    ])
  })

  it("requires matched OAuth and PartyKit settings for user routing", () => {
    expect(
      getMissingProductionAuthEnv({
        AGENT_BRIDGE_ROUTING_MODE: "user",
      })
    ).toEqual(
      expect.arrayContaining([
        "LEGACY_ROOM_URLS_EXPIRE_AT",
        "PARTYKIT_BRIDGE_SECRET",
        "PARTYKIT_HOST",
      ])
    )
  })

  it("accepts Vercel's unpooled database URL as the direct connection", () => {
    const env = {
      DATABASE_DIRECT_URL: " ",
      DATABASE_URL_UNPOOLED: "postgres://direct.example/designer",
    }

    expect(getMissingProductionAuthEnv(env)).not.toContain(
      "DATABASE_DIRECT_URL or DATABASE_URL_UNPOOLED"
    )
  })

  it("derives local defaults without widening trusted origins", () => {
    const env = {
      DESIGNER_ALLOWED_ORIGINS: "https://designer.example.com",
    }

    expect(getAuthBaseUrl(env)).toBe("http://127.0.0.1:3001")
    expect(getAuthTrustedOrigins(env)).toEqual([
      "http://127.0.0.1:3001",
      "https://designer.example.com",
      "http://localhost:3001",
    ])
  })

  it("derives auth URLs from the Vercel deployment host", () => {
    expect(getAuthBaseUrl({ VERCEL_URL: "designer-agent.vercel.app" })).toBe(
      "https://designer-agent.vercel.app"
    )
    expect(
      getAuthTrustedOrigins({ VERCEL_URL: "designer-agent.vercel.app" })
    ).toContain("https://designer-agent.vercel.app")
  })

  it("only enables Google auth when both credentials are configured", () => {
    expect(isGoogleAuthConfigured({ GOOGLE_CLIENT_ID: "id" })).toBe(false)
    expect(
      isGoogleAuthConfigured({
        GOOGLE_CLIENT_ID: "id",
        GOOGLE_CLIENT_SECRET: "secret",
      })
    ).toBe(true)
  })

  it("normalizes temporary Better Auth admin user IDs", () => {
    expect(
      getBetterAuthAdminUserIds({
        BETTER_AUTH_ADMIN_USER_IDS: " user-1, user-2,user-1, , ",
      })
    ).toEqual(["user-1", "user-2"])
    expect(getBetterAuthAdminUserIds({})).toEqual([])
  })
})
