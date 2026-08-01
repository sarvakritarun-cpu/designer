"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, ChevronDown, Copy, LogOut } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import { AgentConnectionStatus } from "@/agent/AgentConnectionStatus"
import { authClient } from "@/lib/auth-client"
import { useAgentBridgeStatus } from "@/agent/context"
import { createMcpUrl } from "@/agent/mcp-session"
import { useOptionalDocumentPersistence } from "@/editor/persistence/PersistenceContext"
import { flushBeforeLogout } from "@/editor/persistence/logout-guard"

import { useAuthenticatedUser } from "./AuthenticatedUserContext"

export function AccountMenu() {
  const router = useRouter()
  const user = useAuthenticatedUser()
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [pending, setPending] = useState(false)
  const [copied, setCopied] = useState(false)
  const [logoutBlocked, setLogoutBlocked] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const bridge = useAgentBridgeStatus()
  const persistence = useOptionalDocumentPersistence()
  const displayName = user.name.trim() || user.email
  const avatarInitial = displayName.charAt(0).toLocaleUpperCase()
  const showAvatarImage = Boolean(user.image) && !avatarFailed

  async function performSignOut() {
    setPending(true)
    setLogoutError(null)
    try {
      await authClient.signOut()
      router.push("/sign-in")
      router.refresh()
    } catch (reason) {
      setLogoutError(reason instanceof Error ? reason.message : "Logout failed")
      setPending(false)
    }
  }

  async function handleSignOut() {
    if (!persistence) {
      await performSignOut()
      return
    }
    setPending(true)
    setLogoutError(null)
    const saved = await flushBeforeLogout(persistence)
    if (!saved) {
      setPending(false)
      setLogoutBlocked(true)
      return
    }
    await performSignOut()
  }

  async function handleCopyMcpUrl() {
    const mcpUrl = bridge?.mcpUrl ?? createMcpUrl(window.location.origin)
    await navigator.clipboard.writeText(mcpUrl)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2_000)
  }

  return (
    <div className="pointer-events-none absolute top-4 right-3 z-40">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Open account menu for ${displayName}`}
          className="pointer-events-auto flex h-10 items-center gap-1 rounded-full border border-editor-border bg-editor-panel/96 py-1 pr-2 pl-1 text-editor-text shadow-editor-panel backdrop-blur transition-colors outline-none hover:bg-editor-control-hover focus-visible:border-editor-focus focus-visible:ring-3 focus-visible:ring-editor-focus/25 data-popup-open:bg-editor-control-active"
          data-testid="account-menu-trigger"
        >
          <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full border border-editor-border bg-editor-control-active text-ui-title font-semibold text-editor-text">
            {showAvatarImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                alt=""
                aria-hidden="true"
                className="size-full object-cover"
                onError={() => setAvatarFailed(true)}
                src={user.image ?? undefined}
              />
            ) : (
              avatarInitial
            )}
          </span>
          <AgentConnectionStatus compact />
          <ChevronDown className="size-4 shrink-0 text-editor-text-muted" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-44"
          data-testid="account-menu"
          sideOffset={8}
        >
          <DropdownMenuItem onClick={() => void handleCopyMcpUrl()}>
            {copied ? <Check /> : <Copy />}
            {copied ? "MCP URL copied" : "Copy MCP URL"}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={pending}
            onClick={handleSignOut}
            variant="destructive"
          >
            <LogOut />
            {pending ? "Logging out…" : "Log out"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {logoutBlocked && (
        <div
          aria-labelledby="logout-save-title"
          aria-modal="true"
          className="pointer-events-auto fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm"
          role="dialog"
        >
          <div className="w-full max-w-md rounded-2xl border border-editor-border bg-editor-panel p-5 text-editor-text shadow-2xl">
            <h2 className="text-base font-semibold" id="logout-save-title">
              Your design is not saved to the cloud
            </h2>
            <p className="mt-2 text-sm text-editor-text-muted">
              The local recovery checkpoint stays on this device. Retry the
              verified cloud save, or log out anyway and recover it after you
              sign in again with this account.
            </p>
            {logoutError && (
              <p className="mt-2 text-sm text-destructive">{logoutError}</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                className="rounded-editor-control px-3 py-2 text-sm text-editor-text-muted hover:bg-editor-control-hover hover:text-editor-text"
                disabled={pending}
                onClick={() => void performSignOut()}
                type="button"
              >
                Log out anyway
              </button>
              <button
                className="rounded-editor-control bg-editor-text px-3 py-2 text-sm font-semibold text-editor-panel disabled:opacity-50"
                disabled={pending}
                onClick={() => void handleSignOut()}
                type="button"
              >
                {pending ? "Retrying…" : "Retry save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
