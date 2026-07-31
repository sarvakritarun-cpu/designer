// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("./AdminUserControls", () => ({
  AdminBanControl: ({ userName }: { userName: string }) => (
    <button type="button">Actions for {userName}</button>
  ),
  AdminImpersonateControl: ({ userName }: { userName: string }) => (
    <button type="button">Impersonate {userName}</button>
  ),
  AdminRoleControl: ({ role }: { role: string }) => <span>{role}</span>,
}))

import { AdminUsersTable } from "./AdminUsersTable"

afterEach(cleanup)

describe("AdminUsersTable", () => {
  it("renders the admin user list", () => {
    render(
      <AdminUsersTable
        currentAdminId="admin-1"
        query={{ field: "email", page: 1, q: "" }}
        total={1}
        users={[
          {
            banReason: null,
            banned: false,
            createdAt: "2026-07-31T08:00:00.000Z",
            email: "ada@example.com",
            id: "user-1",
            image: null,
            name: "Ada Lovelace",
            role: "admin",
          },
        ]}
      />
    )

    expect(screen.getByText("Ada Lovelace")).toBeTruthy()
    expect(screen.getByText("ada@example.com")).toBeTruthy()
    expect(screen.getByText("admin")).toBeTruthy()
    expect(screen.getByText("Active")).toBeTruthy()
    expect(screen.getByText("Jul 31, 2026")).toBeTruthy()
  })

  it("renders a search-specific empty state", () => {
    render(
      <AdminUsersTable
        currentAdminId="admin-1"
        query={{ field: "name", page: 1, q: "Nobody" }}
        total={0}
        users={[]}
      />
    )

    expect(screen.getByText("No matching users")).toBeTruthy()
    expect(screen.getByText(/No name contains/)).toBeTruthy()
    expect(screen.getByRole("link", { name: "Clear search" })).toBeTruthy()
  })
})
