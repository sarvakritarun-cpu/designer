import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

let proxy: typeof import("../proxy").proxy

async function loadProxy(accountsAndAi: "0" | "1") {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_DESIGNER_ACCOUNTS_AND_AI", accountsAndAi)
  ;({ proxy } = await import("../proxy"))
}

afterEach(() => vi.unstubAllEnvs())

describe("proxy while accounts and AI are hidden", () => {
  beforeEach(() => loadProxy("0"))

  it("opens the editor to everyone", async () => {
    const response = await proxy(
      new NextRequest("https://designer.test/design")
    )

    expect(response.status).toBe(200)
  })

  it("sends account pages to the editor, even with a session", async () => {
    for (const path of [
      "/sign-in",
      "/sign-up",
      "/forgot-password",
      "/reset-password",
      "/verify-email",
      "/oauth/consent",
      "/admin/users",
      "/design/some-document",
    ]) {
      const response = await proxy(
        new NextRequest(`https://designer.test${path}`, {
          headers: { cookie: "better-auth.session_token=token" },
        })
      )
      expect(response.headers.get("location")).toBe(
        "https://designer.test/design"
      )
    }
  })

  it("closes account and agent endpoints", async () => {
    for (const path of [
      "/mcp",
      "/agent-bridge/session",
      "/api/agent/eve/v1/session",
      "/api/agent-bridge/ticket",
      "/api/auth/sign-up/email",
      "/api/admin/impersonation/start",
    ]) {
      const response = await proxy(
        new NextRequest(`https://designer.test${path}`)
      )
      expect(response.status).toBe(404)
    }
  })

  it("still guards document and asset endpoints", async () => {
    for (const path of ["/api/documents", "/api/assets/upload"]) {
      const response = await proxy(
        new NextRequest(`https://designer.test${path}`)
      )
      expect(response.status).toBe(401)
    }
  })

  it("keeps the health check and asset cleanup reachable", async () => {
    for (const path of ["/health", "/api/assets/cleanup"]) {
      const response = await proxy(
        new NextRequest(`https://designer.test${path}`)
      )
      expect(response.status).toBe(200)
    }
  })
})

describe("proxy with accounts and AI", () => {
  beforeEach(() => loadProxy("1"))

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
