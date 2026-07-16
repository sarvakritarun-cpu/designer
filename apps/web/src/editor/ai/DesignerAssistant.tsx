import { useCallback, useState } from "react"
import { AssistantRuntimeProvider } from "@assistant-ui/react"
import { useEveAgentRuntime } from "@assistant-ui/eve"

import { useAgentBridgeStatus } from "@/agent/context"

import { canSendToDesignerAgent, EVE_AGENT_HOST } from "./assistant-config"
import { DesignerThread } from "./DesignerThread"

export function DesignerAssistant() {
  const bridge = useAgentBridgeStatus()
  const [error, setError] = useState<Error | null>(null)
  const handleError = useCallback((nextError: Error) => {
    setError(nextError)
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
      <DesignerThread error={error} />
    </AssistantRuntimeProvider>
  )
}
