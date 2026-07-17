import type { ReactNode } from "react"

import type { Editor } from "@workspace/open-pencil-react"
import { useAgentBridge } from "@workspace/open-pencil-react/agent"

import { AGENT_MCP_BRIDGE_ENABLED, AGENT_MCP_BRIDGE_URL } from "./mcp-session"
import { AgentBridgeContext } from "./context"

export function AgentBridgeProvider({
  children,
  editor,
}: {
  children?: ReactNode
  editor: Editor
}) {
  const state = useAgentBridge(editor, {
    clientName: "apps/agent",
    enabled: AGENT_MCP_BRIDGE_ENABLED,
    url: AGENT_MCP_BRIDGE_URL,
  })

  return (
    <AgentBridgeContext.Provider value={state}>
      {children}
    </AgentBridgeContext.Provider>
  )
}
