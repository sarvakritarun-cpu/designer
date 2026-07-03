export type BridgeSessionState = "connected" | "disconnected"

export type BridgeSessionSummary = {
  connectedAt: number | null
  sessionId: string | null
  state: BridgeSessionState
}

export const EmptyBridgeSessionSummary = {
  connectedAt: null,
  sessionId: null,
  state: "disconnected",
} satisfies BridgeSessionSummary
