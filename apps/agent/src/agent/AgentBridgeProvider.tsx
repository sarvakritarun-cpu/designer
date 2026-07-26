import { useMemo, type ReactNode } from "react"

import type { Editor } from "@workspace/open-pencil-react"
import { useAgentBridge } from "@workspace/open-pencil-react/agent"

import {
  AGENT_BRIDGE_ROUTING_MODE,
  AGENT_BRIDGE_TRANSPORT,
  AGENT_MCP_BRIDGE_URL,
  createMcpUrl,
  PARTYKIT_HOST,
} from "./mcp-session"
import { AgentBridgeContext } from "./context"

export function AgentBridgeProvider({
  children,
  documentId,
  editor,
  leaseCredential,
  roomId,
  roomIsEphemeral,
  title,
}: {
  children?: ReactNode
  documentId?: string
  editor: Editor
  leaseCredential?: {
    clientId: string
    leaseToken: string
  }
  roomId: string
  roomIsEphemeral: boolean
  title?: string
}) {
  const state = useAgentBridge(editor, {
    clientName: "apps/agent",
    documentId,
    leaseCredential,
    partykitHost: PARTYKIT_HOST,
    routingMode: AGENT_BRIDGE_ROUTING_MODE,
    roomId,
    title,
    transport: AGENT_BRIDGE_TRANSPORT,
    url: AGENT_MCP_BRIDGE_URL,
  })
  const mcpUrl = useMemo(
    () =>
      typeof window === "undefined"
        ? undefined
        : createMcpUrl(window.location.origin),
    []
  )

  return (
    <AgentBridgeContext.Provider
      value={{ ...state, mcpUrl, roomId, roomIsEphemeral }}
    >
      {children}
    </AgentBridgeContext.Provider>
  )
}
