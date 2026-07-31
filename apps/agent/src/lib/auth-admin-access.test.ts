import { describe, expect, it } from "vitest"

import { adminRole, userRole } from "./auth-admin-access"

describe("admin access control", () => {
  it("grants only the v1 user-management permissions", () => {
    expect(
      adminRole.authorize({
        user: ["list", "get", "set-role", "ban", "impersonate"],
      }).success
    ).toBe(true)

    for (const permission of [
      "create",
      "delete",
      "impersonate-admins",
      "set-password",
      "update",
    ] as const) {
      expect(adminRole.authorize({ user: [permission] }).success).toBe(false)
    }
    expect(adminRole.authorize({ session: ["list"] }).success).toBe(false)
    expect(adminRole.authorize({ session: ["revoke"] }).success).toBe(false)
  })

  it("does not grant administrative permissions to users", () => {
    expect(userRole.authorize({ user: ["list"] }).success).toBe(false)
    expect(userRole.authorize({ user: ["ban"] }).success).toBe(false)
  })
})
