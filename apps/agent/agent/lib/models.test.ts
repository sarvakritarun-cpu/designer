import {
  DEFAULT_DESIGNER_MODEL_ID,
  DESIGNER_MODEL_CATALOG,
} from "@workspace/agent-contracts"
import type { ModelMessage } from "ai"
import { describe, expect, it } from "vitest"

import {
  getDesignerDynamicModelSelection,
  getDesignerModelIdFromMessages,
} from "./models"

function userContextMessage(modelId: string): ModelMessage {
  return {
    content: `Client context:\n${JSON.stringify({
      kind: "designer-turn-context",
      modelSelection: { modelId },
      version: 1,
    })}`,
    role: "user",
  }
}

describe("Designer model selection", () => {
  it("keeps the allowlist limited to the three verified free-tier models", () => {
    expect(DESIGNER_MODEL_CATALOG.map(({ id }) => id)).toEqual([
      "xai/grok-4.1-fast-non-reasoning",
      "google/gemini-2.5-flash-lite",
      "moonshotai/kimi-k3",
    ])
    expect(DEFAULT_DESIGNER_MODEL_ID).toBe("xai/grok-4.1-fast-non-reasoning")
  })

  it("reads a valid selection from the latest versioned client context", () => {
    expect(
      getDesignerModelIdFromMessages([
        userContextMessage("google/gemini-2.5-flash-lite"),
      ])
    ).toBe("google/gemini-2.5-flash-lite")
  })

  it("rejects paid or malformed model overrides", () => {
    expect(
      getDesignerModelIdFromMessages([userContextMessage("openai/gpt-5.6")])
    ).toBeNull()
    expect(getDesignerDynamicModelSelection("openai/gpt-5.6")).toBeNull()
  })

  it("returns dynamic metadata for an approved non-fallback model", () => {
    expect(
      getDesignerDynamicModelSelection("xai/grok-4.1-fast-non-reasoning")
    ).toMatchObject({
      model: "xai/grok-4.1-fast-non-reasoning",
      modelContextWindowTokens: 1_000_000,
    })
  })
})
