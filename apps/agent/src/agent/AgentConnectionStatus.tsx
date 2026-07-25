import { useAgentBridgeStatus } from "./context"

function statusClass(status: string) {
  if (status === "connected") {
    return "bg-emerald-500"
  }
  if (
    status === "connecting" ||
    status === "authenticating" ||
    status === "reconnecting"
  ) {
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
  if (status === "reconnecting") {
    return "Agent reconnecting"
  }
  if (status === "replaced") {
    return "Agent replaced"
  }
  if (status === "disabled") {
    return "Agent disabled"
  }
  if (status === "error") {
    return "Agent error"
  }
  return "Agent disconnected"
}

export function AgentConnectionStatus({
  compact = false,
}: {
  compact?: boolean
}) {
  const state = useAgentBridgeStatus()

  if (!state) {
    return null
  }

  const label = statusLabel(state.status)
  const title = state.error ?? state.sessionId

  if (compact) {
    return (
      <span
        aria-label={label}
        className="inline-flex size-4 items-center justify-center"
        role="status"
        title={title}
      >
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-full ${statusClass(state.status)}`}
        />
      </span>
    )
  }

  return (
    <span
      className="flex min-w-0 items-center gap-1.5 text-muted-foreground"
      title={title}
    >
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${statusClass(state.status)}`}
      />
      <span className="truncate">{label}</span>
    </span>
  )
}
