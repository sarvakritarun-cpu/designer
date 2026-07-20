import {
  DEFAULT_DESIGNER_MODEL_ID,
  DESIGNER_MODEL_CATALOG,
} from "@workspace/agent-contracts"
import type { ModelMessage } from "ai"
import { describe, expect, it } from "vitest"

import designerAgent from "../agent"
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
    expect(
      DESIGNER_MODEL_CATALOG.filter(({ isSelectable }) => isSelectable).map(
        ({ id }) => id
      )
    ).toEqual(["google/gemini-2.5-flash-lite", "moonshotai/kimi-k3"])
    expect(DEFAULT_DESIGNER_MODEL_ID).toBe("moonshotai/kimi-k3")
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

  it("returns dynamic metadata for an approved selectable non-fallback model", () => {
    expect(
      getDesignerDynamicModelSelection("google/gemini-2.5-flash-lite")
    ).toMatchObject({
      model: "google/gemini-2.5-flash-lite",
      modelContextWindowTokens: 1_048_576,
    })
  })

  it("falls back when an allowlisted model is not selectable", () => {
    expect(
      getDesignerDynamicModelSelection("xai/grok-4.1-fast-non-reasoning")
    ).toBeNull()
  })

  it("resolves each selected model when complete turn context reaches step.started", async () => {
    const dynamicModel = designerAgent.model as unknown as {
      events: Record<
        string,
        (
          event: unknown,
          context: { messages: readonly ModelMessage[] }
        ) => unknown
      >
      fallback: string
    }
    const resolveStepModel = dynamicModel.events["step.started"]

    expect(Object.keys(dynamicModel.events)).toEqual(["step.started"])
    expect(resolveStepModel).toBeTypeOf("function")
    expect(
      await resolveStepModel?.(
        {},
        {
          messages: [userContextMessage("xai/grok-4.1-fast-non-reasoning")],
        }
      )
    ).toBeNull()
    expect(
      await resolveStepModel?.(
        {},
        {
          messages: [userContextMessage("google/gemini-2.5-flash-lite")],
        }
      )
    ).toMatchObject({ model: "google/gemini-2.5-flash-lite" })
    expect(
      await resolveStepModel?.(
        {},
        {
          messages: [userContextMessage("moonshotai/kimi-k3")],
        }
      )
    ).toBeNull()
    expect(dynamicModel.fallback).toBe("moonshotai/kimi-k3")
  })
})
