import { describe, expect, it } from "vitest"

import {
  ADMIN_USERS_PAGE_SIZE,
  adminUsersHref,
  parseAdminUsersQuery,
  toListUsersQuery,
} from "./users-query"

describe("admin users query", () => {
  it("maps name search and pagination to Better Auth listUsers", () => {
    const parsed = parseAdminUsersQuery({
      field: "name",
      page: "3",
      q: "  Ada  ",
    })

    expect(parsed).toEqual({ field: "name", page: 3, q: "Ada" })
    expect(toListUsersQuery(parsed)).toEqual({
      limit: ADMIN_USERS_PAGE_SIZE,
      offset: ADMIN_USERS_PAGE_SIZE * 2,
      searchField: "name",
      searchOperator: "contains",
      searchValue: "Ada",
      sortBy: "createdAt",
      sortDirection: "desc",
    })
    expect(adminUsersHref(parsed, 2)).toBe(
      "/admin/users?field=name&q=Ada&page=2"
    )
  })

  it("normalizes invalid values to the email search defaults", () => {
    const parsed = parseAdminUsersQuery({ field: "phone", page: "-10" })
    expect(parsed).toEqual({ field: "email", page: 1, q: "" })
    expect(toListUsersQuery(parsed)).toEqual({
      limit: ADMIN_USERS_PAGE_SIZE,
      offset: 0,
      sortBy: "createdAt",
      sortDirection: "desc",
    })
    expect(adminUsersHref(parsed)).toBe("/admin/users")
  })
})
