import { NextRequest } from "next/server"
import { describe, expect, it } from "vitest"

import { proxy } from "../proxy"

describe("auth proxy", () => {
  it("returns 401 for protected API requests without a session cookie", async () => {
    const response = await proxy(
      new NextRequest("https://designer.test/api/assets/upload")
    )

    expect(response.status).toBe(401)
  })

  it("serves the public landing page without a session cookie", async () => {
    const response = await proxy(new NextRequest("https://designer.test/"))

    expect(response.status).toBe(200)
  })

  it("redirects the protected designer without a session cookie", async () => {
    const response = await proxy(
      new NextRequest("https://designer.test/design?test")
    )

    expect(response.status).toBeGreaterThanOrEqual(300)
    expect(response.status).toBeLessThan(400)
    expect(response.headers.get("location")).toBe(
      "https://designer.test/sign-in?callbackURL=%2Fdesign%3Ftest"
    )
  })

  it("lets auth and cron-secret routes reach their route handlers", async () => {
    await expect(
      proxy(new NextRequest("https://designer.test/api/auth/get-session"))
    ).resolves.toMatchObject({ status: 200 })
    await expect(
      proxy(new NextRequest("https://designer.test/api/assets/cleanup"))
    ).resolves.toMatchObject({ status: 200 })
  })

  it("lets every public MCP and bridge route reach its handler", async () => {
    for (const path of [
      "/mcp",
      "/health",
      "/agent-bridge/auth",
      "/agent-bridge/heartbeat",
      "/agent-bridge/request",
      "/agent-bridge/response",
      "/agent-bridge/session",
      "/agent-bridge/stream",
    ]) {
      await expect(
        proxy(new NextRequest(`https://designer.test${path}`))
      ).resolves.toMatchObject({ status: 200 })
    }
  })
})
