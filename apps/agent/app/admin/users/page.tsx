import { redirect } from "next/navigation"

import { AdminUserSearch } from "@/admin/AdminUserControls"
import { AdminUsersTable, type AdminUserRow } from "@/admin/AdminUsersTable"
import { requireAdminPage } from "@/admin/auth"
import { listAdminUsers } from "@/admin/users-service"
import {
  ADMIN_USERS_PAGE_SIZE,
  adminUsersHref,
  parseAdminUsersQuery,
} from "@/admin/users-query"

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const currentAdmin = await requireAdminPage()
  const query = parseAdminUsersQuery(await searchParams)
  const result = await listAdminUsers(query)
  const totalPages = Math.max(
    1,
    Math.ceil(result.total / ADMIN_USERS_PAGE_SIZE)
  )

  if (query.page > totalPages) {
    redirect(adminUsersHref(query, totalPages))
  }

  const users: AdminUserRow[] = result.users.map((user) => ({
    banReason: user.banReason ?? null,
    banned: Boolean(user.banned),
    createdAt: new Date(user.createdAt).toISOString(),
    email: user.email,
    id: user.id,
    image: user.image ?? null,
    name: user.name,
    role: user.role === "admin" ? "admin" : "user",
  }))

  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-5 sm:py-6">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-lg font-semibold text-editor-text">Users</h1>
          <p className="mt-0.5 text-ui-control text-editor-text-muted">
            Manage account access and administrator roles.
          </p>
        </div>
        <AdminUserSearch field={query.field} query={query.q} />
      </div>
      <AdminUsersTable
        currentAdminId={currentAdmin.id}
        query={query}
        total={result.total}
        users={users}
      />
    </main>
  )
}
