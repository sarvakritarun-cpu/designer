import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  banUser: vi.fn(),
  countAdmins: vi.fn(),
  currentRole: vi.fn(),
  revalidatePath: vi.fn(),
  requireAdmin: vi.fn(),
  setRole: vi.fn(),
  unbanUser: vi.fn(),
}))

vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers()),
}))
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }))
vi.mock("@/admin/auth", () => ({ requireAdminPage: mocks.requireAdmin }))
vi.mock("@/admin/users-service", () => ({
  countPersistedAdmins: mocks.countAdmins,
  getPersistedUserRole: mocks.currentRole,
}))
vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      banUser: mocks.banUser,
      setRole: mocks.setRole,
      unbanUser: mocks.unbanUser,
    },
  },
}))

import {
  INITIAL_ADMIN_ACTION_STATE,
  setUserBanAction,
  setUserRoleAction,
} from "./actions"

function form(values: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.requireAdmin.mockResolvedValue({ id: "admin-1" })
  mocks.currentRole.mockResolvedValue("user")
  mocks.countAdmins.mockResolvedValue(2)
  mocks.setRole.mockResolvedValue({})
  mocks.banUser.mockResolvedValue({})
  mocks.unbanUser.mockResolvedValue({})
})

describe("admin user actions", () => {
  it("validates and applies role changes through Better Auth", async () => {
    const invalid = await setUserRoleAction(
      INITIAL_ADMIN_ACTION_STATE,
      form({ role: "owner", userId: "user-2" })
    )
    expect(invalid.status).toBe("error")
    expect(mocks.setRole).not.toHaveBeenCalled()

    const result = await setUserRoleAction(
      INITIAL_ADMIN_ACTION_STATE,
      form({ role: "admin", userId: "user-2" })
    )
    expect(result).toEqual({ message: "Role updated.", status: "success" })
    expect(mocks.setRole).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { role: "admin", userId: "user-2" },
        headers: expect.any(Headers),
      })
    )
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/users")
  })

  it("rejects removal of the final persisted admin", async () => {
    mocks.currentRole.mockResolvedValue("admin")
    mocks.countAdmins.mockResolvedValue(1)

    const result = await setUserRoleAction(
      INITIAL_ADMIN_ACTION_STATE,
      form({ role: "user", userId: "admin-1" })
    )

    expect(result.status).toBe("error")
    expect(result.message).toMatch(/final admin/i)
    expect(mocks.setRole).not.toHaveBeenCalled()
  })

  it("rejects self-ban before calling Better Auth", async () => {
    const result = await setUserBanAction(
      INITIAL_ADMIN_ACTION_STATE,
      form({ action: "ban", banReason: "", userId: "admin-1" })
    )

    expect(result).toEqual({
      message: "You cannot ban your own account.",
      status: "error",
    })
    expect(mocks.banUser).not.toHaveBeenCalled()
  })

  it("bans and unbans users, then refreshes the users page", async () => {
    const banned = await setUserBanAction(
      INITIAL_ADMIN_ACTION_STATE,
      form({ action: "ban", banReason: "Abuse", userId: "user-2" })
    )
    expect(banned.status).toBe("success")
    expect(mocks.banUser).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { banReason: "Abuse", userId: "user-2" },
      })
    )

    const unbanned = await setUserBanAction(
      INITIAL_ADMIN_ACTION_STATE,
      form({ action: "unban", banReason: "", userId: "user-2" })
    )
    expect(unbanned.status).toBe("success")
    expect(mocks.unbanUser).toHaveBeenCalledWith(
      expect.objectContaining({ body: { userId: "user-2" } })
    )
    expect(mocks.revalidatePath).toHaveBeenCalledTimes(2)
  })
})
