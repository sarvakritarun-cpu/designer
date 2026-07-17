// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react"
import type { Editor } from "@workspace/open-pencil-react"
import { focusAgentSelection } from "@workspace/open-pencil-react/agent"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AIGenerationProvider, useAIGeneration } from "./AIGenerationContext"

function createEditorHarness() {
  let createdListener: (() => void) | null = null
  const nodes = new Set<string>()
  const selectedIds = new Set<string>()
  const editor = {
    graph: {
      getChildren: vi.fn(() => []),
      getNode: vi.fn((id: string) => (nodes.has(id) ? { id } : null)),
    },
    onEditorEvent: vi.fn((event: string, listener: () => void) => {
      if (event === "node:created") createdListener = listener
      return () => undefined
    }),
    select: vi.fn((ids: string[]) => {
      selectedIds.clear()
      for (const id of ids) selectedIds.add(id)
    }),
    state: { currentPageId: "page-1", selectedIds },
    zoomToSelection: vi.fn(),
  } as unknown as Editor

  return {
    addGeneratedNode: (id: string) => {
      nodes.add(id)
      selectedIds.clear()
      selectedIds.add(id)
    },
    editor,
    emitCreated: () => createdListener?.(),
  }
}

function renderGenerationHook(editor: Editor) {
  return renderHook(() => useAIGeneration(), {
    wrapper: ({ children }) => (
      <AIGenerationProvider editor={editor}>{children}</AIGenerationProvider>
    ),
  })
}

describe("AIGenerationProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it("moves an empty canvas from ghost to real design to completion", () => {
    const { editor, emitCreated } = createEditorHarness()
    const { result } = renderGenerationHook(editor)

    act(() => {
      result.current.start({
        attachmentCount: 0,
        prompt: "Create a launch post",
      })
    })
    expect(result.current.state).toMatchObject({
      showGhost: true,
      status: "running",
    })

    act(emitCreated)
    expect(result.current.state).toMatchObject({
      ghostFading: true,
      hasCanvasMutation: true,
      stage: "building",
    })

    act(() => vi.advanceTimersByTime(220))
    expect(result.current.state.showGhost).toBe(false)

    act(() => result.current.complete())
    expect(result.current.state.status).toBe("complete")

    act(() => vi.advanceTimersByTime(4_000))
    expect(result.current.state.status).toBe("idle")
  })

  it("keeps a failed blank generation available for dismissal", () => {
    const { editor } = createEditorHarness()
    const { result } = renderGenerationHook(editor)

    act(() => {
      result.current.start({
        attachmentCount: 0,
        prompt: "Make a sale poster",
      })
    })
    act(() => result.current.fail(new Error("Model timed out")))

    expect(result.current.state).toMatchObject({
      errorMessage: "Model timed out",
      showGhost: true,
      status: "failed",
    })

    act(() => result.current.dismiss())
    expect(result.current.state.status).toBe("idle")
  })

  it("returns to the generated design when the run completes", () => {
    const { addGeneratedNode, editor, emitCreated } = createEditorHarness()
    const { result } = renderGenerationHook(editor)

    act(() => {
      result.current.start({ attachmentCount: 0, prompt: "Create a logo" })
    })
    addGeneratedNode("generated-frame")
    act(() => {
      emitCreated()
      focusAgentSelection(editor)
      result.current.markCanvasNavigation()
    })

    expect(result.current.state.followEnabled).toBe(false)

    act(() => result.current.complete())

    expect(editor.select).toHaveBeenLastCalledWith(["generated-frame"])
    expect(editor.zoomToSelection).toHaveBeenCalledTimes(2)
    expect(result.current.state).toMatchObject({
      followEnabled: true,
      hasCanvasMutation: true,
      status: "complete",
    })
  })
})
