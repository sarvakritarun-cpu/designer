import { useAgentBridgeStatus } from "./context"

function statusClass(status: string) {
  if (status === "connected") {
    return "bg-emerald-500"
  }
  if (status === "connecting" || status === "authenticating") {
    return "bg-amber-500"
  }
  if (status === "disabled") {
    return "bg-muted-foreground"
  }
  return "bg-destructive"
}

function statusLabel(status: string) {
  if (status === "authenticating") {
    return "Agent auth"
  }
  if (status === "connected") {
    return "Agent connected"
  }
  if (status === "connecting") {
    return "Agent connecting"
  }
  if (status === "disabled") {
    return "Agent disabled"
  }
  if (status === "error") {
    return "Agent error"
  }
  return "Agent disconnected"
}

export function AgentConnectionStatus() {
  const state = useAgentBridgeStatus()

  if (!state) {
    return null
  }

  return (
    <span
      className="flex min-w-0 items-center gap-1.5 text-muted-foreground"
      title={state.error ?? state.sessionId}
    >
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${statusClass(state.status)}`}
      />
      <span className="truncate">{statusLabel(state.status)}</span>
    </span>
  )
}
