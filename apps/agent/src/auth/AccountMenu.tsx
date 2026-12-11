"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, ChevronDown, Copy, LogOut } from "lucide-react"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogText,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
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
          className="pointer-events-auto flex h-10 items-center gap-1 rounded-full border border-border bg-panel/96 py-1 pr-2 pl-1 text-foreground shadow-md backdrop-blur transition-colors outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 data-popup-open:bg-accent"
          data-testid="account-menu-trigger"
        >
          <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-accent text-sm font-medium text-foreground">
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
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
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
      <AlertDialog open={logoutBlocked}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogMedia />
            <AlertDialogText>
              <AlertDialogTitle>
                Your design is not saved to the cloud
              </AlertDialogTitle>
              <AlertDialogDescription>
                The local recovery checkpoint stays on this device. Retry the
                verified cloud save, or log out anyway and recover it after you
                sign in again with this account.
              </AlertDialogDescription>
              {logoutError && (
                <p className="text-sm text-destructive">{logoutError}</p>
              )}
            </AlertDialogText>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              disabled={pending}
              onClick={() => void performSignOut()}
              type="button"
              variant="ghost"
            >
              Log out anyway
            </Button>
            <Button
              disabled={pending}
              onClick={() => void handleSignOut()}
              type="button"
            >
              {pending ? "Retrying…" : "Retry save"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
