import { describe, expect, it } from "vitest"

import { authorizationRedirectWithIssuer } from "./OAuthConsentForm"

describe("authorizationRedirectWithIssuer", () => {
  const issuer = "https://designer.sarvakrit.com/api/auth"

  it("adds the authorization server issuer to an OAuth callback", () => {
    const redirect = authorizationRedirectWithIssuer(
      "http://127.0.0.1:63738/callback?code=oauth-code&state=oauth-state",
      issuer
    )

    expect(new URL(redirect).searchParams).toEqual(
      new URLSearchParams({
        code: "oauth-code",
        state: "oauth-state",
        iss: issuer,
      })
    )
  })

  it("normalizes an existing issuer without changing the callback payload", () => {
    const redirect = authorizationRedirectWithIssuer(
      "http://127.0.0.1:63738/callback?code=oauth-code&state=oauth-state&iss=https%3A%2F%2Fstale.example.com",
      issuer
    )
    const callback = new URL(redirect)

    expect(callback.searchParams.get("code")).toBe("oauth-code")
    expect(callback.searchParams.get("state")).toBe("oauth-state")
    expect(callback.searchParams.getAll("iss")).toEqual([issuer])
  })
})
