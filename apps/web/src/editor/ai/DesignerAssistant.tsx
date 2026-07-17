import { useCallback, useMemo, useState } from "react"
import { AssistantRuntimeProvider, Tools, useAui } from "@assistant-ui/react"

import { useAgentBridgeStatus } from "@/agent/context"

import {
  canSendToDesignerAgent,
  DESIGNER_MEDIA_ATTACHMENTS_ENABLED,
  EVE_AGENT_HOST,
} from "./assistant-config"
import { DesignerImageAttachmentAdapter } from "./designer-image-attachment"
import { designerToolToolkit } from "./designer-tool-toolkit"
import { DesignerAssistantSurface } from "./DesignerAssistantSurface"
import { useDesignerEveRuntime } from "./use-designer-eve-runtime"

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

  const attachmentAdapter = useMemo(
    () =>
      DESIGNER_MEDIA_ATTACHMENTS_ENABLED
        ? new DesignerImageAttachmentAdapter()
        : undefined,
    []
  )

  const runtime = useDesignerEveRuntime({
    attachmentAdapter,
    host: EVE_AGENT_HOST,
    isSendDisabled: !canSendToDesignerAgent(bridge?.status),
    maxReconnectAttempts: 2,
    onError: handleError,
    onFinish: handleFinish,
  })
  const aui = useAui({ tools: Tools({ toolkit: designerToolToolkit }) })

  return (
    <AssistantRuntimeProvider aui={aui} runtime={runtime}>
      <DesignerAssistantSurface
        approvalErrorVersion={approvalErrorVersion}
        error={error}
      />
    </AssistantRuntimeProvider>
  )
}
