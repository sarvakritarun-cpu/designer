import { describe, expect, it } from "vitest"

import { isAllowedOrigin, secretsMatch } from "../src/security"

describe("realtime bridge security", () => {
  it("allows configured exact and wildcard origins", () => {
    expect(
      isAllowedOrigin(
        "https://designer.sarvakrit.com",
        "https://designer.sarvakrit.com,*.vercel.app"
      )
    ).toBe(true)
    expect(
      isAllowedOrigin(
        "https://designer-preview.vercel.app",
        "https://designer.sarvakrit.com,*.vercel.app"
      )
    ).toBe(true)
    expect(
      isAllowedOrigin(
        "https://attacker.example",
        "https://designer.sarvakrit.com,*.vercel.app"
      )
    ).toBe(false)
  })

  it("compares non-empty service credentials", async () => {
    await expect(
      secretsMatch("Bearer correct", "Bearer correct")
    ).resolves.toBe(true)
    await expect(secretsMatch("Bearer wrong", "Bearer correct")).resolves.toBe(
      false
    )
    await expect(secretsMatch("", "")).resolves.toBe(false)
  })
})
