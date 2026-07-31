import { count, eq } from "drizzle-orm"
import { headers } from "next/headers"

import { user } from "@/db/auth-schema"
import { db } from "@/db/client"
import { auth } from "@/lib/auth"

import type { AdminUsersQuery } from "./users-query"
import { toListUsersQuery } from "./users-query"

export async function listAdminUsers(query: AdminUsersQuery) {
  return auth.api.listUsers({
    headers: await headers(),
    query: toListUsersQuery(query),
  })
}

export async function countPersistedAdmins() {
  const [result] = await db
    .select({ value: count() })
    .from(user)
    .where(eq(user.role, "admin"))

  return result?.value ?? 0
}

export async function getPersistedUserRole(userId: string) {
  const [result] = await db
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)

  return result?.role ?? null
}
