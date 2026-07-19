import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AssistantRuntimeProvider,
  Suggestions,
  Tools,
  useAui,
  useAuiState,
} from "@assistant-ui/react"
import type { GraphicDesignSkillId } from "@workspace/agent-contracts"

import { useAgentBridgeStatus } from "@/agent/context"
import { useAuthenticatedUser } from "@/auth/AuthenticatedUserContext"

import {
  canSendToDesignerAgent,
  DESIGNER_MEDIA_ATTACHMENTS_ENABLED,
  EVE_AGENT_HOST,
} from "./assistant-config"
import { DesignerImageAttachmentAdapter } from "./designer-image-attachment"
import { DesignerSkillProvider } from "./DesignerSkillContext"
import { DESIGNER_SKILL_SUGGESTIONS } from "./designer-skills"
import { designerToolToolkit } from "./designer-tool-toolkit"
import { useAIGeneration } from "./AIGenerationContext"
import { DesignerAssistantSurface } from "./DesignerAssistantSurface"
import { useDesignerEveRuntime } from "./use-designer-eve-runtime"

function DesignerGenerationObserver() {
  const { setActiveTool } = useAIGeneration()
  const latestToolName = useAuiState((state) => {
    for (
      let messageIndex = state.thread.messages.length - 1;
      messageIndex >= 0;
      messageIndex -= 1
    ) {
      const message = state.thread.messages[messageIndex]
      if (message?.role !== "assistant") continue

      for (
        let partIndex = message.content.length - 1;
        partIndex >= 0;
        partIndex -= 1
      ) {
        const part = message.content[partIndex]
        if (part?.type === "tool-call") return part.toolName
      }
    }
    return null
  })

  useEffect(() => {
    if (latestToolName) setActiveTool(latestToolName)
  }, [latestToolName, setActiveTool])

  return null
}

export function DesignerAssistant() {
  const user = useAuthenticatedUser()
  const bridge = useAgentBridgeStatus()
  const {
    cancel: cancelGeneration,
    complete: completeGeneration,
    fail: failGeneration,
    start: startGeneration,
  } = useAIGeneration()
  const [error, setError] = useState<Error | null>(null)
  const [approvalErrorVersion, setApprovalErrorVersion] = useState(0)
  const [selectedSkillId, setSelectedSkillId] =
    useState<GraphicDesignSkillId | null>(null)
  const handleError = useCallback(
    (nextError: Error) => {
      setError(nextError)
      setApprovalErrorVersion((version) => version + 1)
      failGeneration(nextError)
    },
    [failGeneration]
  )
  const handleFinish = useCallback(() => {
    setError(null)
    completeGeneration()
  }, [completeGeneration])
  const handleSkillConsumed = useCallback((skillId: GraphicDesignSkillId) => {
    setSelectedSkillId((current) => (current === skillId ? null : current))
  }, [])
  const handleSkillRestore = useCallback((skillId: GraphicDesignSkillId) => {
    setSelectedSkillId((current) => current ?? skillId)
  }, [])

  const attachmentAdapter = useMemo(
    () =>
      DESIGNER_MEDIA_ATTACHMENTS_ENABLED
        ? new DesignerImageAttachmentAdapter({ ownerId: user.id })
        : undefined,
    [user.id]
  )

  const runtime = useDesignerEveRuntime({
    attachmentAdapter,
    getDesignerTurnContext: useCallback(
      () =>
        selectedSkillId ? { graphicDesignSkill: selectedSkillId } : undefined,
      [selectedSkillId]
    ),
    host: EVE_AGENT_HOST,
    isSendDisabled: !canSendToDesignerAgent(bridge?.status),
    maxReconnectAttempts: 2,
    onDesignerRunCancel: cancelGeneration,
    onDesignerRunStart: startGeneration,
    onDesignerSkillConsumed: handleSkillConsumed,
    onDesignerSkillRestore: handleSkillRestore,
    onError: handleError,
    onFinish: handleFinish,
  })
  const aui = useAui({
    suggestions: Suggestions(DESIGNER_SKILL_SUGGESTIONS),
    tools: Tools({ toolkit: designerToolToolkit }),
  })

  return (
    <AssistantRuntimeProvider aui={aui} runtime={runtime}>
      <DesignerSkillProvider
        selectedSkillId={selectedSkillId}
        setSelectedSkillId={setSelectedSkillId}
      >
        <DesignerGenerationObserver />
        <DesignerAssistantSurface
          approvalErrorVersion={approvalErrorVersion}
          error={error}
        />
      </DesignerSkillProvider>
    </AssistantRuntimeProvider>
  )
}
