import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND")
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`)
  }),
  session: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
  redirect: mocks.redirect,
}))

vi.mock("@/lib/auth-server", () => ({
  getSessionOrNull: mocks.session,
}))

vi.mock("@/db/client", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({ limit: mocks.limit }),
      }),
    }),
  },
}))

import { hasAdminAccess, requireAdminPage } from "./auth"

beforeEach(() => {
  vi.clearAllMocks()
  delete process.env.BETTER_AUTH_ADMIN_USER_IDS
})

describe("admin authorization", () => {
  it("accepts a persisted admin role or temporary bootstrap ID", () => {
    expect(hasAdminAccess("user-1", "admin", [])).toBe(true)
    expect(hasAdminAccess("bootstrap", "user", ["bootstrap"])).toBe(true)
    expect(hasAdminAccess("user-1", "user", [])).toBe(false)
  })

  it("redirects unauthenticated page requests to sign in", async () => {
    mocks.session.mockResolvedValue(null)

    await expect(requireAdminPage()).rejects.toThrow(
      "REDIRECT:/sign-in?callbackURL=%2Fadmin%2Fusers"
    )
  })

  it("hides the admin area from authenticated non-admins", async () => {
    mocks.session.mockResolvedValue({ user: { id: "user-1" } })
    mocks.limit.mockResolvedValue([
      {
        email: "user@example.com",
        id: "user-1",
        image: null,
        name: "User",
        role: "user",
      },
    ])

    await expect(requireAdminPage()).rejects.toThrow("NOT_FOUND")
    expect(mocks.notFound).toHaveBeenCalledOnce()
  })
})
