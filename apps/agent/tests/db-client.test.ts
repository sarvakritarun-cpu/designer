import { describe, expect, it } from "vitest"

import { getDirectDatabaseUrl } from "../src/db/client"

describe("direct database URL", () => {
  it("prefers the explicitly configured direct URL", () => {
    expect(
      getDirectDatabaseUrl({
        DATABASE_DIRECT_URL: "postgres://explicit.example/designer",
        DATABASE_URL_UNPOOLED: "postgres://vercel.example/designer",
        NODE_ENV: "production",
      })
    ).toBe("postgres://explicit.example/designer")
  })

  it("uses Vercel's unpooled URL when the explicit URL is absent", () => {
    expect(
      getDirectDatabaseUrl({
        DATABASE_URL_UNPOOLED: "postgres://vercel.example/designer",
        NODE_ENV: "production",
      })
    ).toBe("postgres://vercel.example/designer")
  })

  it("rejects production without a session-level connection", () => {
    expect(() => getDirectDatabaseUrl({ NODE_ENV: "production" })).toThrow(
      "DATABASE_DIRECT_URL or DATABASE_URL_UNPOOLED is required in production."
    )
  })
})
