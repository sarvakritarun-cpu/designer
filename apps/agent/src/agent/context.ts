import { createContext, useContext } from "react"

import type { AgentBridgeState } from "@workspace/open-pencil-react/agent"

export type AgentBridgeContextValue = AgentBridgeState & {
  mcpUrl?: string
  roomId?: string
  roomIsEphemeral?: boolean
}

export const AgentBridgeContext = createContext<AgentBridgeContextValue | null>(
  null
)

export function useAgentBridgeStatus() {
  return useContext(AgentBridgeContext)
}
