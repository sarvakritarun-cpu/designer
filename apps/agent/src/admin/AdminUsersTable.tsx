import Link from "next/link"
import { ChevronLeft, ChevronRight, Users } from "lucide-react"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { Card } from "@workspace/ui/components/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"

import type { AdminUsersQuery } from "./users-query"
import { ADMIN_USERS_PAGE_SIZE, adminUsersHref } from "./users-query"
import {
  AdminBanControl,
  AdminImpersonateControl,
  AdminRoleControl,
} from "./AdminUserControls"

export type AdminUserRow = {
  banReason: string | null
  banned: boolean
  createdAt: string
  email: string
  id: string
  image: string | null
  name: string
  role: "admin" | "user"
}

const dateFormatter = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
})

export function AdminUsersTable({
  currentAdminId,
  query,
  total,
  users,
}: {
  currentAdminId: string
  query: AdminUsersQuery
  total: number
  users: AdminUserRow[]
}) {
  const totalPages = Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE))
  const start = total === 0 ? 0 : (query.page - 1) * ADMIN_USERS_PAGE_SIZE + 1
  const end = Math.min(query.page * ADMIN_USERS_PAGE_SIZE, total)

  return (
    <Card className="overflow-hidden shadow-none">
      {users.length ? (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-60">User</TableHead>
              <TableHead className="min-w-56">Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-12 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => {
              const displayName = user.name.trim() || user.email
              return (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar>
                        <AvatarFallback>
                          {displayName.charAt(0).toLocaleUpperCase()}
                        </AvatarFallback>
                        {user.image ? (
                          <AvatarImage alt="" src={user.image} />
                        ) : null}
                      </Avatar>
                      <div className="min-w-0">
                        <p className="max-w-48 truncate text-ui-control font-medium text-editor-text">
                          {displayName}
                        </p>
                        <p className="max-w-48 truncate text-ui-meta text-editor-text-muted">
                          {user.id}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-editor-text-muted">
                    {user.email}
                  </TableCell>
                  <TableCell>
                    <AdminRoleControl
                      key={`${user.id}:${user.role}`}
                      role={user.role}
                      userId={user.id}
                      userName={displayName}
                    />
                  </TableCell>
                  <TableCell>
                    <Badge
                      title={user.banReason ?? undefined}
                      variant={user.banned ? "destructive" : "success"}
                    >
                      {user.banned ? "Banned" : "Active"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-editor-text-muted">
                    {dateFormatter.format(new Date(user.createdAt))}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <AdminImpersonateControl
                        currentAdminId={currentAdminId}
                        role={user.role}
                        userId={user.id}
                        userName={displayName}
                      />
                      <AdminBanControl
                        banned={user.banned}
                        currentAdminId={currentAdminId}
                        userId={user.id}
                        userName={displayName}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      ) : (
        <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
          <span className="grid size-10 place-items-center rounded-editor-control bg-editor-control text-editor-text-muted">
            <Users className="size-5" />
          </span>
          <h2 className="mt-3 text-ui-title font-semibold">
            {query.q ? "No matching users" : "No users yet"}
          </h2>
          <p className="mt-1 max-w-sm text-ui-control text-editor-text-muted">
            {query.q
              ? `No ${query.field} contains “${query.q}”.`
              : "Users will appear here after they create an account."}
          </p>
          {query.q ? (
            <Button
              className="mt-4"
              render={<Link href="/admin/users" />}
              variant="outline"
            >
              Clear search
            </Button>
          ) : null}
        </div>
      )}
      <footer className="flex min-h-12 flex-col items-center justify-between gap-2 border-t border-editor-border px-3 py-2 sm:flex-row">
        <p className="text-ui-meta text-editor-text-muted">
          Showing {start}-{end} of {total}
        </p>
        <div className="flex items-center gap-1">
          {query.page > 1 ? (
            <Button
              aria-label="Previous page"
              render={<Link href={adminUsersHref(query, query.page - 1)} />}
              size="icon-sm"
              variant="ghost"
            >
              <ChevronLeft />
            </Button>
          ) : (
            <Button
              aria-label="Previous page"
              disabled
              size="icon-sm"
              variant="ghost"
            >
              <ChevronLeft />
            </Button>
          )}
          <span className="min-w-20 text-center text-ui-meta text-editor-text-muted">
            Page {query.page} of {totalPages}
          </span>
          {query.page < totalPages ? (
            <Button
              aria-label="Next page"
              render={<Link href={adminUsersHref(query, query.page + 1)} />}
              size="icon-sm"
              variant="ghost"
            >
              <ChevronRight />
            </Button>
          ) : (
            <Button
              aria-label="Next page"
              disabled
              size="icon-sm"
              variant="ghost"
            >
              <ChevronRight />
            </Button>
          )}
        </div>
      </footer>
    </Card>
  )
}
