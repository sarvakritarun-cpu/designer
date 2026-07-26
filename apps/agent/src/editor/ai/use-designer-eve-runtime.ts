/* eslint-disable react-hooks/refs -- This adapter mirrors assistant-ui's Eve runtime and uses refs to preserve message identity inside external-store callbacks. */
import { useMemo, useRef, useState } from "react"
import {
  fromThreadMessageLike,
  generateId,
  pickExternalStoreSharedOptions,
  useExternalStoreRuntime,
  useRuntimeAdapters,
  type AppendMessage,
  type ExternalStoreSharedOptions,
  type RespondToToolApprovalOptions,
  type ThreadMessage,
  type ToolExecutionStatus,
} from "@assistant-ui/react"
import {
  convertEveMessages,
  getEveMessageContent,
  type UseEveAgentRuntimeOptions,
} from "@assistant-ui/eve"
import {
  DEFAULT_DESIGNER_MODEL_ID,
  type GraphicDesignSkillId,
  type DesignerTurnContext,
  getDesignerAssetContentPath,
  parseDesignerAssetFilename,
  resolveGraphicDesignFormat,
} from "@workspace/agent-contracts"
import { useEveAgent, type EveMessageData } from "eve/react"
import type { InputResponse } from "eve/client"

import type { DesignerImageAttachmentAdapter } from "./designer-image-attachment"
import {
  addDesignerSkillDirective,
  getAppendMessageText,
  getDesignerSkillIdFromText,
  stripDesignerSkillDirectives,
} from "./designer-skill-directive"
import { createDesignerTurnContext } from "./designer-skills"

const USER_STAGED_STATUS = {
  type: "complete",
  reason: "unknown",
} as const

function toEveInputResponse(
  response: RespondToToolApprovalOptions
): InputResponse {
  return {
    requestId: response.approvalId,
    optionId: response.optionId ?? (response.approved ? "approve" : "deny"),
    ...(response.reason && { text: response.reason }),
  }
}

const truncateThreadMessages = (
  messages: readonly ThreadMessage[],
  parentId: string | null
) => {
  if (parentId === null) return []
  const parentIndex = messages.findIndex((message) => message.id === parentId)
  if (parentIndex === -1) return []
  return messages.slice(0, parentIndex + 1)
}

export function getReplayedAttachments(data: EveMessageData, index: number) {
  const message = data.messages[index]
  if (message?.role !== "user") return []

  return message.parts.flatMap((part) => {
    if (part.type !== "file") return []
    const parsed = parseDesignerAssetFilename(part.filename)
    if (!parsed) return []

    return [
      {
        id: parsed.assetId,
        type: "image" as const,
        name: parsed.name,
        contentType: "image/webp",
        status: { type: "complete" as const },
        content: [
          {
            type: "image" as const,
            image: getDesignerAssetContentPath(parsed.assetId, "thumbnail"),
            filename: parsed.name,
          },
        ],
      },
    ]
  })
}

type DesignerEveRuntimeOptions = UseEveAgentRuntimeOptions & {
  attachmentAdapter?: DesignerImageAttachmentAdapter
  getDesignerTurnContext?: () => DesignerTurnContext
  onDesignerRunCancel?: () => void
  onDesignerRunStart?: (input: {
    attachmentCount: number
    prompt: string
  }) => void
  onDesignerSkillConsumed?: (skillId: GraphicDesignSkillId) => void
  onDesignerSkillRestore?: (skillId: GraphicDesignSkillId) => void
  onDesignerTokenUsageChange?: (usage: DesignerTokenUsage | undefined) => void
}

export type DesignerTokenUsage = {
  cachedInputTokens?: number
  inputTokens?: number
  outputTokens?: number
  totalTokens: number
}

export function toDesignerTokenUsage(usage: {
  cacheReadTokens?: number
  inputTokens?: number
  outputTokens?: number
}): DesignerTokenUsage {
  const inputTokens = usage.inputTokens ?? 0
  const outputTokens = usage.outputTokens ?? 0

  return {
    ...(usage.cacheReadTokens !== undefined
      ? { cachedInputTokens: usage.cacheReadTokens }
      : {}),
    ...(usage.inputTokens !== undefined ? { inputTokens } : {}),
    ...(usage.outputTokens !== undefined ? { outputTokens } : {}),
    totalTokens: inputTokens + outputTokens,
  }
}

export function useDesignerEveRuntime(options: DesignerEveRuntimeOptions = {}) {
  const {
    attachmentAdapter,
    adapters,
    getDesignerTurnContext,
    onDesignerRunCancel,
    onDesignerRunStart,
    onDesignerSkillConsumed,
    onDesignerSkillRestore,
    onDesignerTokenUsageChange,
    ...eveOptions
  } = options
  const pendingSkillIdRef = useRef<GraphicDesignSkillId | null>(null)
  const restorePendingSkill = () => {
    const skillId = pendingSkillIdRef.current
    pendingSkillIdRef.current = null
    if (skillId) onDesignerSkillRestore?.(skillId)
  }
  const agent = useEveAgent({
    ...eveOptions,
    onEvent: (event) => {
      if (event.type === "session.started") {
        onDesignerTokenUsageChange?.(undefined)
      } else if (event.type === "step.completed" && event.data.usage) {
        onDesignerTokenUsageChange?.(toDesignerTokenUsage(event.data.usage))
      }
      eveOptions.onEvent?.(event)
    },
    onError: (error) => {
      restorePendingSkill()
      eveOptions.onError?.(error)
    },
    onFinish: (snapshot) => {
      pendingSkillIdRef.current = null
      eveOptions.onFinish?.(snapshot)
    },
  })
  const runtimeAdapters = useRuntimeAdapters()
  const [toolStatuses, setToolStatuses] = useState<
    Record<string, ToolExecutionStatus>
  >({})
  const [stagedMessages, setStagedMessages] = useState<ThreadMessage[] | null>(
    null
  )
  const createdAtByMessageIdRef = useRef(new Map<string, Date>())
  const stagedInputsRef = useRef(
    new Map<
      string,
      { message: AppendMessage; runConfig: AppendMessage["runConfig"] }
    >()
  )
  const getDesignerTurnContextRef = useRef(getDesignerTurnContext)
  getDesignerTurnContextRef.current = getDesignerTurnContext

  const buildDesignerTurnContext = (message: AppendMessage) => {
    const visiblePrompt = stripDesignerSkillDirectives(
      getAppendMessageText(message)
    )
    const directiveSkillId = getDesignerSkillIdFromText(
      getAppendMessageText(message)
    )
    const baseContext = getDesignerTurnContextRef.current?.() ?? {
      kind: "designer-turn-context" as const,
      modelSelection: { modelId: DEFAULT_DESIGNER_MODEL_ID },
      version: 1 as const,
    }
    return createDesignerTurnContext({
      ...baseContext,
      designerAssets: attachmentAdapter?.getAssetRefs(message.attachments),
      formatResolution: resolveGraphicDesignFormat(
        visiblePrompt,
        baseContext.formatSelection ?? "auto"
      ),
      ...(directiveSkillId ? { graphicDesignSkill: directiveSkillId } : {}),
    })
  }

  const sendDesignerMessage = async (message: AppendMessage) => {
    const clientContext = buildDesignerTurnContext(message)
    const enrichedMessage = addDesignerSkillDirective(
      message,
      clientContext?.graphicDesignSkill
    )
    const skillId = clientContext?.graphicDesignSkill

    onDesignerRunStart?.({
      attachmentCount: enrichedMessage.attachments?.length ?? 0,
      prompt: stripDesignerSkillDirectives(
        getAppendMessageText(enrichedMessage)
      ),
    })

    const sendPromise = agent.send({
      message: getEveMessageContent(enrichedMessage),
      ...(clientContext ? { clientContext } : {}),
    })

    if (skillId) {
      pendingSkillIdRef.current = skillId
      onDesignerSkillConsumed?.(skillId)
    }

    try {
      await sendPromise
    } catch (error) {
      restorePendingSkill()
      throw error
    }
  }

  const hasExecutingTools = Object.values(toolStatuses).some(
    (status) => status?.type === "executing"
  )
  const isRunning =
    agent.status === "submitted" ||
    agent.status === "streaming" ||
    hasExecutingTools

  const convertedMessages = useMemo(() => {
    const createdAtByMessageId = createdAtByMessageIdRef.current
    const messageIds = new Set(agent.data.messages.map((message) => message.id))
    for (const messageId of createdAtByMessageId.keys()) {
      if (!messageIds.has(messageId)) createdAtByMessageId.delete(messageId)
    }

    return convertEveMessages(agent.data, {
      isRunning,
      getCreatedAt: (message) => {
        const existing = createdAtByMessageId.get(message.id)
        if (existing) return existing
        const createdAt = new Date()
        createdAtByMessageId.set(message.id, createdAt)
        return createdAt
      },
    }).map((message, index) =>
      message.role === "user"
        ? { ...message, attachments: getReplayedAttachments(agent.data, index) }
        : message
    )
  }, [agent.data, isRunning])

  const messages = stagedMessages ?? convertedMessages
  const messagesRef = useRef(messages)
  messagesRef.current = messages

  const stageUserMessage = (message: AppendMessage) => {
    const threadMessage = fromThreadMessageLike(
      message,
      generateId(),
      USER_STAGED_STATUS
    )
    stagedInputsRef.current.set(threadMessage.id, {
      message,
      runConfig: message.runConfig,
    })
    setStagedMessages([
      ...truncateThreadMessages(messagesRef.current, message.parentId),
      threadMessage,
    ])
  }

  return useExternalStoreRuntime({
    ...pickExternalStoreSharedOptions(options as ExternalStoreSharedOptions),
    messages,
    isRunning,
    unstable_enableToolInvocations: true,
    setToolStatuses,
    adapters: {
      attachments:
        attachmentAdapter ??
        adapters?.attachments ??
        runtimeAdapters?.attachments,
      speech: adapters?.speech,
      dictation: adapters?.dictation,
      voice: adapters?.voice,
      feedback: adapters?.feedback,
    },
    onNew: async (message) => {
      if (!(message.startRun ?? message.role === "user")) {
        const clientContext = buildDesignerTurnContext(message)
        stageUserMessage(
          addDesignerSkillDirective(message, clientContext?.graphicDesignSkill)
        )
        return
      }

      await sendDesignerMessage(message)
    },
    ...(stagedMessages
      ? {
          onReload: async (parentId: string | null) => {
            const staged = parentId
              ? stagedInputsRef.current.get(parentId)
              : null
            if (!staged) {
              throw new Error("Runtime does not support reloading messages.")
            }
            stagedInputsRef.current.delete(parentId!)
            setStagedMessages(null)
            await sendDesignerMessage(staged.message)
          },
        }
      : {}),
    onCancel: () => {
      onDesignerRunCancel?.()
      agent.stop()
      return Promise.resolve()
    },
    onRespondToToolApproval: async (response) => {
      await agent.send({ inputResponses: [toEveInputResponse(response)] })
    },
  })
}
