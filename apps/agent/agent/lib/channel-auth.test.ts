import { describe, expect, it, vi } from "vitest"

import { mvpAnonymousAuth } from "./channel-auth"

describe("mvpAnonymousAuth", () => {
  it("accepts anonymous browser traffic when explicitly enabled", async () => {
    const anonymousAuth = vi.fn(() => ({
      attributes: {},
      authenticator: "none",
      principalId: "anonymous",
      principalType: "anonymous" as const,
    }))
    const auth = mvpAnonymousAuth(anonymousAuth, {
      EVE_ALLOW_ANONYMOUS: " true ",
    })
    const request = new Request("https://agent.test/eve/v1/session")

    expect(await auth(request)).toMatchObject({
      principalId: "anonymous",
      principalType: "anonymous",
    })
    expect(anonymousAuth).toHaveBeenCalledWith(request)
  })

  it("fails closed when anonymous access is not enabled", async () => {
    const anonymousAuth = vi.fn()
    const auth = mvpAnonymousAuth(anonymousAuth, {})

    expect(
      await auth(new Request("https://agent.test/eve/v1/session"))
    ).toBeNull()
    expect(anonymousAuth).not.toHaveBeenCalled()
  })
})
