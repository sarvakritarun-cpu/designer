"use client"

import { useState } from "react"
import { ShieldAlert } from "lucide-react"
import { Button } from "@workspace/ui/components/button"

export function ImpersonationBannerClient({
  adminName,
  targetName,
}: {
  adminName: string
  targetName: string
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")

  async function stopImpersonating() {
    setPending(true)
    setError("")
    try {
      const response = await fetch("/api/admin/impersonation/stop", {
        credentials: "same-origin",
        method: "POST",
      })
      const result = (await response.json().catch(() => null)) as {
        error?: { message?: string }
        redirectTo?: string
      } | null

      if (!response.ok) {
        throw new Error(
          result?.error?.message ?? "Unable to stop impersonating."
        )
      }

      window.location.assign(result?.redirectTo ?? "/admin/users")
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to stop impersonating."
      )
      setPending(false)
    }
  }

  return (
    <div
      className="sticky top-0 z-50 flex min-h-10 items-center justify-between gap-3 border-b border-border bg-warning-bg px-3 py-2 text-warning-foreground"
      role="status"
    >
      <div className="flex min-w-0 items-center gap-2">
        <ShieldAlert className="size-4 shrink-0" />
        <p className="truncate text-xs">
          {adminName} is impersonating {targetName}
          {error ? (
            <span className="ml-2 font-medium text-destructive">{error}</span>
          ) : null}
        </p>
      </div>
      <Button
        disabled={pending}
        onClick={() => void stopImpersonating()}
        size="sm"
        type="button"
        variant="outline"
      >
        {pending ? "Stopping..." : "Stop impersonating"}
      </Button>
    </div>
  )
}
