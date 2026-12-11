import type { ComponentProps } from "react"

import { AgentBridgeProvider } from "@/agent/AgentBridgeProvider"
import { AccountMenu } from "@/auth/AccountMenu"

/** The agent connection and account menu around a signed-in user's editor. */
export function AccountFeatures({
  children,
  ...bridge
}: ComponentProps<typeof AgentBridgeProvider>) {
  return (
    <AgentBridgeProvider {...bridge}>
      {children}
      <AccountMenu />
    </AgentBridgeProvider>
  )
}
