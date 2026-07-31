import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  callBetterAuthAdminEndpoint: vi.fn(),
  canImpersonateTarget: vi.fn(),
  createImpersonationAudit: vi.fn(),
  getAdminUser: vi.fn(),
  getImpersonationTarget: vi.fn(),
  getSessionFromHeaders: vi.fn(),
  markImpersonationAuditFailed: vi.fn(),
  markImpersonationAuditStarted: vi.fn(),
  markLatestImpersonationAuditStopped: vi.fn(),
}))

vi.mock("@/lib/auth-server", () => ({
  getSessionFromHeaders: mocks.getSessionFromHeaders,
}))

vi.mock("@/admin/auth", () => ({
  getAdminUser: mocks.getAdminUser,
}))

vi.mock("@/admin/impersonation", () => ({
  canImpersonateTarget: mocks.canImpersonateTarget,
  clientAddress: () => "127.0.0.1",
  createImpersonationAudit: mocks.createImpersonationAudit,
  getImpersonationTarget: mocks.getImpersonationTarget,
  markImpersonationAuditFailed: mocks.markImpersonationAuditFailed,
  markImpersonationAuditStarted: mocks.markImpersonationAuditStarted,
  markLatestImpersonationAuditStopped:
    mocks.markLatestImpersonationAuditStopped,
}))

vi.mock("@/admin/better-auth-proxy", () => ({
  callBetterAuthAdminEndpoint: mocks.callBetterAuthAdminEndpoint,
  jsonError: (message: string, status: number) =>
    Response.json({ error: { message } }, { status }),
  jsonWithCookies: (data: unknown, source: Response) => {
    const headers = new Headers({ "content-type": "application/json" })
    const cookie = source.headers.get("set-cookie")
    if (cookie) headers.append("set-cookie", cookie)
    return new Response(JSON.stringify(data), { headers })
  },
  parseResponseMessage: (text: string, fallback: string) => text || fallback,
  sessionIdFromImpersonationPayload: () => "impersonation-session-1",
}))

import { POST as startImpersonation } from "../app/api/admin/impersonation/start/route"
import { POST as stopImpersonation } from "../app/api/admin/impersonation/stop/route"

function jsonRequest(path: string, body?: unknown) {
  return new Request(`http://127.0.0.1:3001${path}`, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      cookie: "better-auth.session_token=session-token",
      "user-agent": "vitest",
    },
    method: "POST",
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getSessionFromHeaders.mockResolvedValue({
    session: { id: "admin-session-1" },
    user: { id: "admin-1" },
  })
  mocks.getAdminUser.mockResolvedValue({
    email: "admin@example.com",
    id: "admin-1",
    name: "Admin",
  })
  mocks.getImpersonationTarget.mockResolvedValue({
    banned: false,
    email: "user@example.com",
    id: "user-1",
    name: "User",
    role: "user",
  })
  mocks.canImpersonateTarget.mockReturnValue(null)
  mocks.createImpersonationAudit.mockResolvedValue("audit-1")
  mocks.markImpersonationAuditFailed.mockResolvedValue(undefined)
  mocks.markImpersonationAuditStarted.mockResolvedValue(undefined)
  mocks.markLatestImpersonationAuditStopped.mockResolvedValue(undefined)
  mocks.callBetterAuthAdminEndpoint.mockResolvedValue(
    new Response(
      JSON.stringify({ session: { id: "impersonation-session-1" } }),
      {
        headers: {
          "set-cookie":
            "better-auth.session_token=impersonated; Path=/; HttpOnly",
        },
      }
    )
  )
})

describe("admin impersonation routes", () => {
  it("requires a reason before starting impersonation", async () => {
    const response = await startImpersonation(
      jsonRequest("/api/admin/impersonation/start", {
        reason: " ",
        userId: "user-1",
      })
    )

    expect(response.status).toBe(400)
    expect(mocks.createImpersonationAudit).not.toHaveBeenCalled()
    expect(mocks.callBetterAuthAdminEndpoint).not.toHaveBeenCalled()
  })

  it("audits and rejects blocked impersonation targets", async () => {
    mocks.canImpersonateTarget.mockReturnValue(
      "Administrator accounts cannot be impersonated."
    )

    const response = await startImpersonation(
      jsonRequest("/api/admin/impersonation/start", {
        reason: "Support ticket",
        userId: "user-1",
      })
    )

    expect(response.status).toBe(400)
    expect(mocks.createImpersonationAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        adminUserId: "admin-1",
        reason: "Support ticket",
        targetUserId: "user-1",
      })
    )
    expect(mocks.markImpersonationAuditFailed).toHaveBeenCalledWith(
      "audit-1",
      "Administrator accounts cannot be impersonated."
    )
    expect(mocks.callBetterAuthAdminEndpoint).not.toHaveBeenCalled()
  })

  it("starts impersonation, records the session, and forwards cookies", async () => {
    const response = await startImpersonation(
      jsonRequest("/api/admin/impersonation/start", {
        reason: "Debug customer issue",
        userId: "user-1",
      })
    )

    await expect(response.json()).resolves.toEqual({
      ok: true,
      redirectTo: "/design",
    })
    expect(response.headers.get("set-cookie")).toContain("impersonated")
    expect(mocks.callBetterAuthAdminEndpoint).toHaveBeenCalledWith(
      expect.any(Request),
      "impersonate-user",
      { userId: "user-1" }
    )
    expect(mocks.markImpersonationAuditStarted).toHaveBeenCalledWith(
      "audit-1",
      "impersonation-session-1"
    )
  })

  it("stops impersonation, restores admin cookies, and marks audit stopped", async () => {
    mocks.getSessionFromHeaders.mockResolvedValue({
      session: {
        id: "impersonation-session-1",
        impersonatedBy: "admin-1",
      },
      user: { id: "user-1" },
    })
    mocks.callBetterAuthAdminEndpoint.mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        headers: {
          "set-cookie": "better-auth.session_token=admin; Path=/; HttpOnly",
        },
      })
    )

    const response = await stopImpersonation(
      jsonRequest("/api/admin/impersonation/stop")
    )

    await expect(response.json()).resolves.toEqual({
      ok: true,
      redirectTo: "/admin/users",
    })
    expect(response.headers.get("set-cookie")).toContain("admin")
    expect(mocks.markLatestImpersonationAuditStopped).toHaveBeenCalledWith({
      adminUserId: "admin-1",
      impersonationSessionId: "impersonation-session-1",
      targetUserId: "user-1",
    })
  })

  it("rejects stop requests when the session is not impersonating", async () => {
    const response = await stopImpersonation(
      jsonRequest("/api/admin/impersonation/stop")
    )

    expect(response.status).toBe(400)
    expect(mocks.callBetterAuthAdminEndpoint).not.toHaveBeenCalled()
  })
})
