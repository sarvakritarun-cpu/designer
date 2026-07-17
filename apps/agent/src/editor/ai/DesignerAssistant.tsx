import { useCallback, useState } from "react"
import { AssistantRuntimeProvider } from "@assistant-ui/react"
import { useEveAgentRuntime } from "@assistant-ui/eve"

import { useAgentBridgeStatus } from "@/agent/context"

import { canSendToDesignerAgent, EVE_AGENT_HOST } from "./assistant-config"
import { DesignerAssistantSurface } from "./DesignerAssistantSurface"

export function DesignerAssistant() {
  const bridge = useAgentBridgeStatus()
  const [error, setError] = useState<Error | null>(null)
  const [approvalErrorVersion, setApprovalErrorVersion] = useState(0)
  const handleError = useCallback((nextError: Error) => {
    setError(nextError)
    setApprovalErrorVersion((version) => version + 1)
  }, [])
  const handleFinish = useCallback(() => {
    setError(null)
  }, [])

  const runtime = useEveAgentRuntime({
    host: EVE_AGENT_HOST,
    isSendDisabled: !canSendToDesignerAgent(bridge?.status),
    maxReconnectAttempts: 2,
    onError: handleError,
    onFinish: handleFinish,
  })

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <DesignerAssistantSurface
        approvalErrorVersion={approvalErrorVersion}
        error={error}
      />
    </AssistantRuntimeProvider>
  )
}
