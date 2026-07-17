import type { Editor } from "@open-pencil/core/editor"
import { describe, expect, it, vi } from "vitest"

import {
  beginAgentViewportRun,
  disableAgentViewportFollow,
  endAgentViewportRun,
  focusAgentSelection,
  jumpToLatestAgentDesign,
} from "./viewport"

function createEditor() {
  const nodes = new Set(["frame-1", "text-1"])
  const selectedIds = new Set(["frame-1"])
  const editor = {
    graph: { getNode: (id: string) => (nodes.has(id) ? { id } : null) },
    select: vi.fn((ids: string[]) => {
      selectedIds.clear()
      for (const id of ids) selectedIds.add(id)
    }),
    state: { selectedIds },
    zoomToSelection: vi.fn(),
  } as unknown as Editor

  return { editor, selectedIds }
}

describe("agent viewport coordination", () => {
  it("focuses only the first generated selection during an active run", () => {
    const { editor, selectedIds } = createEditor()

    beginAgentViewportRun(editor)
    focusAgentSelection(editor)
    selectedIds.clear()
    selectedIds.add("text-1")
    focusAgentSelection(editor)

    expect(editor.zoomToSelection).toHaveBeenCalledTimes(1)
  })

  it("stops automatic focus after user navigation", () => {
    const { editor } = createEditor()

    beginAgentViewportRun(editor)
    disableAgentViewportFollow(editor)
    focusAgentSelection(editor)

    expect(editor.zoomToSelection).not.toHaveBeenCalled()
  })

  it("jumps to every generated root collected during the run", () => {
    const { editor, selectedIds } = createEditor()

    beginAgentViewportRun(editor)
    focusAgentSelection(editor)
    selectedIds.clear()
    selectedIds.add("text-1")
    focusAgentSelection(editor)
    disableAgentViewportFollow(editor)

    expect(jumpToLatestAgentDesign(editor)).toBe(true)
    expect(editor.select).toHaveBeenCalledWith(["frame-1", "text-1"])
    expect(editor.zoomToSelection).toHaveBeenCalledTimes(2)

    endAgentViewportRun(editor)
  })
})
