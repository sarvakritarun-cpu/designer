// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { INITIAL_AI_GENERATION_STATE } from "../ai/generation-state"
import { AIGenerationOverlay } from "./EditorCanvas"

afterEach(cleanup)

describe("AIGenerationOverlay", () => {
  it("shows a neutral immediate ghost without a visible stage badge", () => {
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
    expect(screen.getByTestId("ai-generation-status").textContent).toContain(
      "Finding the right references"
    )
    expect(screen.getByTestId("ai-generation-status").className).toContain(
      "sr-only"
    )
    expect(screen.getByTestId("ai-generation-frame").className).toContain(
      "bg-editor-panel"
    )
    expect(screen.getByTestId("ai-generation-ghost").innerHTML).not.toContain(
      "agent-create"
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

    expect(
      screen.getByTestId("ai-generation-action-notice").textContent
    ).toContain("Couldn’t finish the design")
    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss generation error" })
    )
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})
