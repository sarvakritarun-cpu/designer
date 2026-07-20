import { afterEach, describe, expect, it, vi } from "vitest"

import {
  createDesignerEveToken,
  designerSessionAuth,
} from "../agent/lib/auth/eve-auth"

const TEST_SECRET = "test-secret-that-is-long-enough-for-hs256-signing"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("Designer Eve authentication", () => {
  it("maps a server-signed Better Auth user to an Eve user principal", async () => {
    vi.stubEnv("EVE_INTERNAL_AUTH_SECRET", TEST_SECRET)
    const token = await createDesignerEveToken({
      email: "designer@example.com",
      id: "user_123",
      name: "Designer",
    })

    const auth = await designerSessionAuth()(
      new Request("https://designer.test/eve/v1/session", {
        headers: { authorization: `Bearer ${token}` },
      })
    )

    expect(auth).toMatchObject({
      attributes: {
        email: "designer@example.com",
        name: "Designer",
      },
      authenticator: "designer-session",
      issuer: "designer-web",
      principalId: "designer-web:user_123",
      principalType: "user",
      subject: "user_123",
    })
  })

  it("rejects tokens that were not signed by the internal proxy", async () => {
    vi.stubEnv("EVE_INTERNAL_AUTH_SECRET", TEST_SECRET)
    const auth = await designerSessionAuth()(
      new Request("https://designer.test/eve/v1/session", {
        headers: { authorization: "Bearer invalid" },
      })
    )

    expect(auth).toBeNull()
  })
})
