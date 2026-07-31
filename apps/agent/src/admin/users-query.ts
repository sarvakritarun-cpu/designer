import type { AdminRoleName } from "@/lib/auth-admin-access"
import { ADMIN_ROLE_NAMES } from "@/lib/auth-admin-access"

export const ADMIN_USERS_PAGE_SIZE = 20

export type AdminSearchField = "email" | "name"

export type AdminUsersQuery = {
  field: AdminSearchField
  page: number
  q: string
}

type SearchParams = Record<string, string | string[] | undefined>

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export function parseAdminUsersQuery(
  searchParams: SearchParams
): AdminUsersQuery {
  const rawField = firstValue(searchParams.field)
  const rawPage = Number.parseInt(firstValue(searchParams.page) ?? "1", 10)

  return {
    field: rawField === "name" ? "name" : "email",
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1,
    q: (firstValue(searchParams.q) ?? "").trim().slice(0, 200),
  }
}

export function toListUsersQuery(query: AdminUsersQuery) {
  return {
    limit: ADMIN_USERS_PAGE_SIZE,
    offset: (query.page - 1) * ADMIN_USERS_PAGE_SIZE,
    sortBy: "createdAt",
    sortDirection: "desc" as const,
    ...(query.q
      ? {
          searchField: query.field,
          searchOperator: "contains" as const,
          searchValue: query.q,
        }
      : {}),
  }
}

export function adminUsersHref(query: AdminUsersQuery, page = query.page) {
  const params = new URLSearchParams()
  if (query.field !== "email") params.set("field", query.field)
  if (query.q) params.set("q", query.q)
  if (page > 1) params.set("page", String(page))
  const suffix = params.toString()
  return suffix ? `/admin/users?${suffix}` : "/admin/users"
}

export function isAdminRoleName(value: string): value is AdminRoleName {
  return ADMIN_ROLE_NAMES.some((role) => role === value)
}
