"use client"

import { useActionState, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import {
  Check,
  MoreHorizontal,
  Search,
  ShieldOff,
  ShieldX,
  UserRoundCheck,
  X,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"

import type { AdminSearchField } from "./users-query"
import {
  INITIAL_ADMIN_ACTION_STATE,
  setUserBanAction,
  setUserRoleAction,
  type AdminActionState,
} from "../../app/admin/users/actions"

export function AdminUserSearch({
  field,
  query,
}: {
  field: AdminSearchField
  query: string
}) {
  const router = useRouter()
  const [searchField, setSearchField] = useState<AdminSearchField>(field)
  const [searchQuery, setSearchQuery] = useState(query)

  function submitSearch() {
    const params = new URLSearchParams()
    if (searchField !== "email") params.set("field", searchField)
    if (searchQuery.trim()) params.set("q", searchQuery.trim())
    const suffix = params.toString()
    router.push(suffix ? `/admin/users?${suffix}` : "/admin/users")
  }

  return (
    <form
      className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault()
        submitSearch()
      }}
    >
      <Label className="sr-only" htmlFor="admin-search-field">
        Search field
      </Label>
      <Select
        onValueChange={(value) =>
          setSearchField(value === "name" ? "name" : "email")
        }
        value={searchField}
      >
        <SelectTrigger className="w-full sm:w-24" id="admin-search-field">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="email">Email</SelectItem>
          <SelectItem value="name">Name</SelectItem>
        </SelectContent>
      </Select>
      <div className="flex min-w-0 flex-1 sm:w-72">
        <Label className="sr-only" htmlFor="admin-user-search">
          Search users
        </Label>
        <Input
          className="rounded-r-none"
          id="admin-user-search"
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder={`Search by ${searchField}`}
          value={searchQuery}
        />
        {searchQuery ? (
          <Button
            aria-label="Clear user search"
            className="-ml-px rounded-none border-editor-border"
            onClick={() => {
              setSearchQuery("")
              router.push(
                searchField === "email"
                  ? "/admin/users"
                  : `/admin/users?field=${searchField}`
              )
            }}
            size="icon"
            type="button"
            variant="outline"
          >
            <X />
          </Button>
        ) : null}
        <Button
          aria-label="Search users"
          className="-ml-px rounded-l-none"
          size="icon"
          type="submit"
        >
          <Search />
        </Button>
      </div>
    </form>
  )
}

export function AdminRoleControl({
  role,
  userId,
  userName,
}: {
  role: "admin" | "user"
  userId: string
  userName: string
}) {
  const [state, formAction, pending] = useActionState(
    setUserRoleAction,
    INITIAL_ADMIN_ACTION_STATE
  )
  const [selectedRole, setSelectedRole] = useState(role)

  return (
    <form action={formAction} className="flex min-w-36 items-start gap-1.5">
      <input name="userId" type="hidden" value={userId} />
      <input name="role" type="hidden" value={selectedRole} />
      <div className="min-w-0">
        <Select
          disabled={pending}
          onValueChange={(value) =>
            setSelectedRole(value === "admin" ? "admin" : "user")
          }
          value={selectedRole}
        >
          <SelectTrigger
            aria-label={`Role for ${userName}`}
            className="w-24 capitalize"
            size="sm"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="user">User</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
        {state.status === "error" ? (
          <p
            className="mt-1 max-w-48 text-ui-meta whitespace-normal text-destructive"
            role="alert"
          >
            {state.message}
          </p>
        ) : null}
      </div>
      <Button
        aria-label={`Save role for ${userName}`}
        disabled={pending || selectedRole === role}
        size="icon-sm"
        type="submit"
        variant="ghost"
      >
        <Check />
      </Button>
    </form>
  )
}

export function AdminBanControl({
  banned,
  currentAdminId,
  userId,
  userName,
}: {
  banned: boolean
  currentAdminId: string
  userId: string
  userName: string
}) {
  const [open, setOpen] = useState(false)
  const [state, formAction, pending] = useActionState(
    async (previousState: AdminActionState, formData: FormData) => {
      const result = await setUserBanAction(previousState, formData)
      if (result.status === "success") setOpen(false)
      return result
    },
    INITIAL_ADMIN_ACTION_STATE
  )
  const selfBan = currentAdminId === userId && !banned

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button
        aria-label={`${banned ? "Unban" : "Ban"} ${userName}`}
        disabled={selfBan}
        onClick={() => setOpen(true)}
        size="icon-sm"
        title={selfBan ? "You cannot ban your own account" : undefined}
        variant="ghost"
      >
        <MoreHorizontal />
      </Button>
      <SheetContent className="sm:max-w-md" side="right">
        <form action={formAction} className="flex min-h-0 flex-1 flex-col">
          <input name="action" type="hidden" value={banned ? "unban" : "ban"} />
          <input name="userId" type="hidden" value={userId} />
          <SheetHeader>
            <div className="mb-2 grid size-9 place-items-center rounded-editor-control bg-destructive/10 text-destructive">
              {banned ? (
                <ShieldOff className="size-4" />
              ) : (
                <ShieldX className="size-4" />
              )}
            </div>
            <SheetTitle>{banned ? "Unban user" : "Ban user"}</SheetTitle>
            <SheetDescription>
              {banned
                ? `${userName} will be able to sign in again.`
                : `${userName} will be signed out and prevented from signing in.`}
            </SheetDescription>
          </SheetHeader>
          {!banned ? (
            <div className="space-y-2 px-6">
              <Label htmlFor={`ban-reason-${userId}`}>Reason (optional)</Label>
              <textarea
                className="min-h-24 w-full resize-y rounded-editor-control border border-editor-border bg-editor-control px-2.5 py-2 text-ui-control text-editor-text outline-none placeholder:text-editor-text-muted focus-visible:border-editor-focus focus-visible:ring-1 focus-visible:ring-editor-focus/25"
                id={`ban-reason-${userId}`}
                maxLength={500}
                name="banReason"
                placeholder="Internal context for this ban"
              />
            </div>
          ) : (
            <input name="banReason" type="hidden" value="" />
          )}
          {state.status === "error" ? (
            <p
              className="mx-6 mt-3 text-ui-control text-destructive"
              role="alert"
            >
              {state.message}
            </p>
          ) : null}
          <SheetFooter className="mt-auto flex-row justify-end">
            <Button
              disabled={pending}
              onClick={() => setOpen(false)}
              type="button"
              variant="ghost"
            >
              Cancel
            </Button>
            <Button
              disabled={pending}
              type="submit"
              variant={banned ? "default" : "destructive"}
            >
              {pending
                ? banned
                  ? "Unbanning..."
                  : "Banning..."
                : banned
                  ? "Unban user"
                  : "Ban user"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

export function AdminImpersonateControl({
  currentAdminId,
  role,
  userId,
  userName,
}: {
  currentAdminId: string
  role: "admin" | "user"
  userId: string
  userName: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  const unavailableReason =
    currentAdminId === userId
      ? "You cannot impersonate your own account"
      : role === "admin"
        ? "Administrators cannot be impersonated"
        : ""

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      setError("A reason is required.")
      return
    }

    setPending(true)
    setError("")
    try {
      const response = await fetch("/api/admin/impersonation/start", {
        body: JSON.stringify({ reason: trimmedReason, userId }),
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        method: "POST",
      })
      const result = (await response.json().catch(() => null)) as {
        error?: { message?: string }
        redirectTo?: string
      } | null

      if (!response.ok) {
        throw new Error(
          result?.error?.message ?? "Unable to impersonate this user."
        )
      }

      setOpen(false)
      router.push(result?.redirectTo ?? "/design")
      router.refresh()
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to impersonate this user."
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) {
          setError("")
          setReason("")
        }
      }}
    >
      <Button
        aria-label={`Impersonate ${userName}`}
        disabled={Boolean(unavailableReason)}
        onClick={() => setOpen(true)}
        size="icon-sm"
        title={unavailableReason || undefined}
        variant="ghost"
      >
        <UserRoundCheck />
      </Button>
      <SheetContent className="sm:max-w-md" side="right">
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit}>
          <SheetHeader>
            <div className="mb-2 grid size-9 place-items-center rounded-editor-control bg-editor-control text-editor-text">
              <UserRoundCheck className="size-4" />
            </div>
            <SheetTitle>Impersonate user</SheetTitle>
            <SheetDescription>
              You will be signed in as {userName}. This action is audited.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-2 px-6">
            <Label htmlFor={`impersonation-reason-${userId}`}>Reason</Label>
            <textarea
              className="min-h-28 w-full resize-y rounded-editor-control border border-editor-border bg-editor-control px-2.5 py-2 text-ui-control text-editor-text outline-none placeholder:text-editor-text-muted focus-visible:border-editor-focus focus-visible:ring-1 focus-visible:ring-editor-focus/25"
              id={`impersonation-reason-${userId}`}
              maxLength={1000}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Support request, debugging context, or incident reference"
              required
              value={reason}
            />
          </div>
          {error ? (
            <p
              className="mx-6 mt-3 text-ui-control text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          <SheetFooter className="mt-auto flex-row justify-end">
            <Button
              disabled={pending}
              onClick={() => setOpen(false)}
              type="button"
              variant="ghost"
            >
              Cancel
            </Button>
            <Button disabled={pending} type="submit">
              {pending ? "Starting..." : "Start impersonation"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
