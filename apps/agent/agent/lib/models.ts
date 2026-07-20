import {
  DESIGNER_MODEL_CATALOG,
  DesignerModelIdSchema,
  DesignerTurnContextSchema,
  type DesignerModelId,
} from "@workspace/agent-contracts"
import type { ModelMessage } from "ai"

import { DESIGNER_MODEL_ID, DESIGNER_MODEL_PROVIDER_OPTIONS } from "./config"

const CLIENT_CONTEXT_PREFIX = "Client context:\n"

const MODEL_BY_ID = new Map(
  DESIGNER_MODEL_CATALOG.map((model) => [model.id, model])
)

const DYNAMIC_GATEWAY_OPTIONS = {
  providerOptions: {
    gateway: {
      tags: ["designer", "eve"],
    },
  },
} satisfies Record<string, unknown>

function messageTextParts(message: ModelMessage) {
  if (message.role !== "user") return []
  if (typeof message.content === "string") return [message.content]

  return message.content.flatMap((part) =>
    part.type === "text" ? [part.text] : []
  )
}

export function getDesignerModelIdFromMessages(
  messages: readonly ModelMessage[]
): DesignerModelId | null {
  for (
    let messageIndex = messages.length - 1;
    messageIndex >= 0;
    messageIndex--
  ) {
    const message = messages[messageIndex]
    if (!message) continue

    const textParts = messageTextParts(message)
    for (let partIndex = textParts.length - 1; partIndex >= 0; partIndex--) {
      const text = textParts[partIndex]
      if (!text?.startsWith(CLIENT_CONTEXT_PREFIX)) continue

      try {
        const parsed = DesignerTurnContextSchema.safeParse(
          JSON.parse(text.slice(CLIENT_CONTEXT_PREFIX.length))
        )
        if (parsed.success) return parsed.data.modelSelection.modelId
      } catch {
        // Ignore non-Designer client context and continue toward older entries.
      }
    }
  }

  return null
}

export function getDesignerDynamicModelSelection(modelId: unknown) {
  const parsedId = DesignerModelIdSchema.safeParse(modelId)
  const selected = parsedId.success ? MODEL_BY_ID.get(parsedId.data) : undefined
  if (
    !selected ||
    !selected.isSelectable ||
    selected.id === DESIGNER_MODEL_ID
  ) {
    return null
  }

  return {
    model: selected.id,
    modelContextWindowTokens: selected.contextWindowTokens,
    modelOptions: DYNAMIC_GATEWAY_OPTIONS,
  }
}

export function getDesignerFallbackModelSelection() {
  const fallback = MODEL_BY_ID.get(DESIGNER_MODEL_ID)
  if (!fallback) {
    throw new Error(
      `Missing Designer fallback model metadata: ${DESIGNER_MODEL_ID}`
    )
  }

  return {
    model: fallback.id,
    modelContextWindowTokens: fallback.contextWindowTokens,
    modelOptions: {
      providerOptions: DESIGNER_MODEL_PROVIDER_OPTIONS,
    },
  }
}
