import { createContext, useContext } from "react"

import type { AgentBridgeState } from "@workspace/open-pencil-react/agent"

export const AgentBridgeContext = createContext<AgentBridgeState | null>(null)

export function useAgentBridgeStatus() {
  return useContext(AgentBridgeContext)
}
