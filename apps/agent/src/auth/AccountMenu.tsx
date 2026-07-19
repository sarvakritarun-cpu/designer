"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LogOut, UserRound } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

import { authClient } from "@/lib/auth-client"

import { useAuthenticatedUser } from "./AuthenticatedUserContext"

export function AccountMenu() {
  const router = useRouter()
  const user = useAuthenticatedUser()
  const [pending, setPending] = useState(false)

  async function handleSignOut() {
    setPending(true)
    await authClient.signOut()
    router.push("/sign-in")
    router.refresh()
  }

  return (
    <div className="pointer-events-none absolute top-4 right-3 z-40">
      <div className="pointer-events-auto flex items-center gap-2 rounded-editor-control border border-editor-border bg-editor-surface/95 px-2 py-1 shadow-lg backdrop-blur">
        <UserRound className="size-4 text-editor-text-muted" />
        <span className="max-w-[12rem] truncate text-ui-control text-editor-text">
          {user.name || user.email}
        </span>
        <Button
          aria-label="Sign out"
          disabled={pending}
          onClick={handleSignOut}
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          <LogOut />
        </Button>
      </div>
    </div>
  )
}
