import { useMemo, type ReactNode } from "react"

import type { Editor } from "@workspace/open-pencil-react"
import { useAgentBridge } from "@workspace/open-pencil-react/agent"

import {
  AGENT_BRIDGE_TRANSPORT,
  AGENT_MCP_BRIDGE_URL,
  createRoomMcpUrl,
  PARTYKIT_HOST,
} from "./mcp-session"
import { AgentBridgeContext } from "./context"

export function AgentBridgeProvider({
  children,
  editor,
  roomId,
  roomIsEphemeral,
}: {
  children?: ReactNode
  editor: Editor
  roomId: string
  roomIsEphemeral: boolean
}) {
  const state = useAgentBridge(editor, {
    clientName: "apps/agent",
    partykitHost: PARTYKIT_HOST,
    roomId,
    transport: AGENT_BRIDGE_TRANSPORT,
    url: AGENT_MCP_BRIDGE_URL,
  })
  const mcpUrl = useMemo(
    () =>
      typeof window === "undefined"
        ? undefined
        : createRoomMcpUrl(window.location.origin, roomId),
    [roomId]
  )

  return (
    <AgentBridgeContext.Provider
      value={{ ...state, mcpUrl, roomId, roomIsEphemeral }}
    >
      {children}
    </AgentBridgeContext.Provider>
  )
}
