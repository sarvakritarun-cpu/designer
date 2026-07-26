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

import { useAuthenticatedUser } from "./AuthenticatedUserContext"

export function AccountMenu() {
  const router = useRouter()
  const user = useAuthenticatedUser()
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [pending, setPending] = useState(false)
  const [copied, setCopied] = useState(false)
  const bridge = useAgentBridgeStatus()
  const displayName = user.name.trim() || user.email
  const avatarInitial = displayName.charAt(0).toLocaleUpperCase()
  const showAvatarImage = Boolean(user.image) && !avatarFailed

  async function handleSignOut() {
    setPending(true)
    await authClient.signOut()
    router.push("/sign-in")
    router.refresh()
  }

  async function handleCopyMcpUrl() {
    if (!bridge?.mcpUrl) return
    await navigator.clipboard.writeText(bridge.mcpUrl)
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
          <DropdownMenuItem
            disabled={!bridge?.mcpUrl}
            onClick={() => void handleCopyMcpUrl()}
          >
            {copied ? <Check /> : <Copy />}
            {copied ? "MCP URL copied" : "Copy MCP URL"}
          </DropdownMenuItem>
          {bridge?.roomIsEphemeral && (
            <p className="px-2 py-1.5 text-xs text-editor-text-muted">
              This URL expires when this tab closes.
            </p>
          )}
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
    </div>
  )
}
