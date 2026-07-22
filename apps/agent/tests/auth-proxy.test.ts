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

  it("redirects protected pages without a session cookie", async () => {
    const response = await proxy(new NextRequest("https://designer.test/"))

    expect(response.status).toBeGreaterThanOrEqual(300)
    expect(response.status).toBeLessThan(400)
    expect(response.headers.get("location")).toBe(
      "https://designer.test/sign-in?callbackURL=%2F"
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

  it("lets public MCP and bridge compatibility routes reach their handlers", async () => {
    for (const path of [
      "/mcp",
      "/health",
      "/agent-bridge/request",
      "/agent-bridge/session",
    ]) {
      await expect(
        proxy(new NextRequest(`https://designer.test${path}`))
      ).resolves.toMatchObject({ status: 200 })
    }
  })

  it("keeps browser bridge routes protected", async () => {
    for (const path of [
      "/agent-bridge/auth",
      "/agent-bridge/heartbeat",
      "/agent-bridge/response",
      "/agent-bridge/stream",
    ]) {
      const response = await proxy(
        new NextRequest(`https://designer.test${path}`)
      )
      expect(response.status).toBeGreaterThanOrEqual(300)
      expect(response.status).toBeLessThan(400)
    }
  })
})
