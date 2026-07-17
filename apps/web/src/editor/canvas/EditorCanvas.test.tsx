// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { INITIAL_AI_GENERATION_STATE } from "../ai/generation-state"
import { AIGenerationOverlay } from "./EditorCanvas"

afterEach(cleanup)

describe("AIGenerationOverlay", () => {
  it("shows an immediate ghost and a real generation stage", () => {
    render(
      <AIGenerationOverlay
        onDismiss={vi.fn()}
        onJumpToDesign={vi.fn()}
        state={{
          ...INITIAL_AI_GENERATION_STATE,
          showGhost: true,
          stage: "researching",
          status: "running",
        }}
      />
    )

    expect(screen.getByTestId("ai-generation-ghost")).toBeTruthy()
    expect(screen.getByRole("status").textContent).toContain(
      "Finding the right references"
    )
  })

  it("offers a stable jump action after the user leaves the design", () => {
    const onJumpToDesign = vi.fn()
    render(
      <AIGenerationOverlay
        onDismiss={vi.fn()}
        onJumpToDesign={onJumpToDesign}
        state={{
          ...INITIAL_AI_GENERATION_STATE,
          followEnabled: false,
          hasCanvasMutation: true,
          status: "complete",
        }}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "Jump to design" }))
    expect(onJumpToDesign).toHaveBeenCalledOnce()
  })

  it("keeps a failed blank generation visible and dismissible", () => {
    const onDismiss = vi.fn()
    render(
      <AIGenerationOverlay
        onDismiss={onDismiss}
        onJumpToDesign={vi.fn()}
        state={{
          ...INITIAL_AI_GENERATION_STATE,
          errorMessage: "Model timed out",
          showGhost: true,
          status: "failed",
        }}
      />
    )

    expect(screen.getByText("Couldn’t finish the design")).toBeTruthy()
    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss generation error" })
    )
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})
