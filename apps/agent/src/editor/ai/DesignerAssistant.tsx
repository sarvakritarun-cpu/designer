import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AssistantRuntimeProvider,
  Suggestions,
  Tools,
  useAui,
  useAuiState,
} from "@assistant-ui/react"
import {
  DESIGNER_MODEL_CATALOG,
  DEFAULT_DESIGNER_MODEL_ID,
  DesignerModelIdSchema,
  type DesignerModelId,
  type GraphicDesignFormatSelection,
  type GraphicDesignSkillId,
  GraphicDesignFormatSelectionSchema,
} from "@workspace/agent-contracts"
import { describeAgentScene, useEditor } from "@workspace/open-pencil-react"

import { useAgentBridgeStatus } from "@/agent/context"
import { useAuthenticatedUser } from "@/auth/AuthenticatedUserContext"

import { canSendToDesignerAgent, EVE_AGENT_HOST } from "./assistant-config"
import { DesignerImageAttachmentAdapter } from "./designer-image-attachment"
import { DesignerSkillProvider } from "./DesignerSkillContext"
import { DESIGNER_SKILL_SUGGESTIONS } from "./designer-skills"
import { designerToolToolkit } from "./designer-tool-toolkit"
import { useAIGeneration } from "./AIGenerationContext"
import { DesignerAssistantSurface } from "./DesignerAssistantSurface"
import { useDesignerEveRuntime } from "./use-designer-eve-runtime"
import type { DesignerTokenUsage } from "./use-designer-eve-runtime"

const MODEL_STORAGE_KEY = "designer.ai.model"
const FORMAT_STORAGE_KEY = "designer.ai.format"
const SELECTABLE_DESIGNER_MODEL_IDS = new Set<DesignerModelId>(
  DESIGNER_MODEL_CATALOG.filter((model) => model.isSelectable).map(
    (model) => model.id
  )
)

function isSelectableDesignerModelId(
  modelId: DesignerModelId
): modelId is DesignerModelId {
  return SELECTABLE_DESIGNER_MODEL_IDS.has(modelId)
}

function readStoredDesignerModelId(): DesignerModelId {
  if (typeof window === "undefined") return DEFAULT_DESIGNER_MODEL_ID

  try {
    const parsed = DesignerModelIdSchema.safeParse(
      window.localStorage.getItem(MODEL_STORAGE_KEY)
    )
    if (parsed.success && isSelectableDesignerModelId(parsed.data)) {
      return parsed.data
    }
    return DEFAULT_DESIGNER_MODEL_ID
  } catch {
    return DEFAULT_DESIGNER_MODEL_ID
  }
}

function persistDesignerModelId(modelId: DesignerModelId) {
  try {
    window.localStorage.setItem(MODEL_STORAGE_KEY, modelId)
  } catch {
    // The selector remains usable when browser storage is unavailable.
  }
}

function readStoredDesignerFormat(): GraphicDesignFormatSelection {
  if (typeof window === "undefined") return "auto"

  try {
    const parsed = GraphicDesignFormatSelectionSchema.safeParse(
      window.localStorage.getItem(FORMAT_STORAGE_KEY)
    )
    return parsed.success ? parsed.data : "auto"
  } catch {
    return "auto"
  }
}

function persistDesignerFormat(format: GraphicDesignFormatSelection) {
  try {
    window.localStorage.setItem(FORMAT_STORAGE_KEY, format)
  } catch {
    // The selector remains usable when browser storage is unavailable.
  }
}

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
  const editor = useEditor()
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
  const [selectedFormat, setSelectedFormat] =
    useState<GraphicDesignFormatSelection>(readStoredDesignerFormat)
  const [selectedModelId, setSelectedModelId] = useState<DesignerModelId>(
    readStoredDesignerModelId
  )
  const [tokenUsage, setTokenUsage] = useState<DesignerTokenUsage>()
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
  const handleModelChange = useCallback((modelId: DesignerModelId) => {
    setSelectedModelId(modelId)
    persistDesignerModelId(modelId)
  }, [])
  const handleFormatChange = useCallback(
    (format: GraphicDesignFormatSelection) => {
      setSelectedFormat(format)
      persistDesignerFormat(format)
    },
    []
  )

  const attachmentAdapter = useMemo(
    () => new DesignerImageAttachmentAdapter({ ownerId: user.id }),
    [user.id]
  )

  const runtime = useDesignerEveRuntime({
    attachmentAdapter,
    getDesignerTurnContext: useCallback(
      () => ({
        canvasSnapshot: {
          scene: JSON.parse(
            JSON.stringify(
              describeAgentScene(editor, { maxDepth: 3, maxNodes: 80 })
            )
          ),
          sceneVersion: editor.state.sceneVersion,
        },
        formatSelection: selectedFormat,
        kind: "designer-turn-context" as const,
        ...(selectedSkillId ? { graphicDesignSkill: selectedSkillId } : {}),
        modelSelection: { modelId: selectedModelId },
        version: 1 as const,
      }),
      [editor, selectedFormat, selectedModelId, selectedSkillId]
    ),
    host: EVE_AGENT_HOST,
    isSendDisabled: !canSendToDesignerAgent(bridge?.status),
    maxReconnectAttempts: 2,
    onDesignerRunCancel: cancelGeneration,
    onDesignerRunStart: startGeneration,
    onDesignerSkillConsumed: handleSkillConsumed,
    onDesignerSkillRestore: handleSkillRestore,
    onDesignerTokenUsageChange: setTokenUsage,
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
          onFormatChange={handleFormatChange}
          onModelChange={handleModelChange}
          selectedFormat={selectedFormat}
          selectedModelId={selectedModelId}
          tokenUsage={tokenUsage}
        />
      </DesignerSkillProvider>
    </AssistantRuntimeProvider>
  )
}
