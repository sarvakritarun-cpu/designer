import { createAccessControl } from "better-auth/plugins/access"
import { defaultStatements } from "better-auth/plugins/admin/access"

export const adminAccessControl = createAccessControl(defaultStatements)

export const adminRole = adminAccessControl.newRole({
  user: ["list", "get", "set-role", "ban", "impersonate"],
  session: [],
})

export const userRole = adminAccessControl.newRole({
  user: [],
  session: [],
})

export const adminRoles = {
  admin: adminRole,
  user: userRole,
}

export const ADMIN_ROLE_NAMES = ["user", "admin"] as const

export type AdminRoleName = (typeof ADMIN_ROLE_NAMES)[number]
