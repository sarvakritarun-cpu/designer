import { act, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { createEditor } from "@open-pencil/core/editor"

import { OpenPencilProvider } from "./context"
import { useSelectionState } from "./selection-state"
import { useEditorVersion } from "./store"
import { useViewportState } from "./viewport-state"

function StateProbe() {
  const version = useEditorVersion()
  const selection = useSelectionState()
  const viewport = useViewportState()

  return (
    <output data-testid="state">
      {JSON.stringify({
        version,
        selectedCount: selection.selectedCount,
        selectedIds: selection.selectedIds,
        selectedNodeType: selection.selectedNodeType,
        zoom: viewport.zoom,
      })}
    </output>
  )
}

function readState() {
  const element = screen.getByTestId("state")
  return JSON.parse(element.textContent ?? "{}") as {
    version: number
    selectedCount: number
    selectedIds: string[]
    selectedNodeType: string | null
    zoom: number
  }
}

describe("editor store hooks", () => {
  it("updates React state from editor selection and viewport events", () => {
    const editor = createEditor({
      getViewportSize: () => ({ width: 800, height: 600 }),
    })
    const nodeId = editor.createShape("RECTANGLE", 10, 20, 120, 80)

    render(
      <OpenPencilProvider editor={editor}>
        <StateProbe />
      </OpenPencilProvider>
    )

    expect(readState()).toMatchObject({
      selectedCount: 0,
      selectedIds: [],
      selectedNodeType: null,
      zoom: 1,
    })

    act(() => {
      editor.select([nodeId])
    })

    expect(readState()).toMatchObject({
      selectedCount: 1,
      selectedIds: [nodeId],
      selectedNodeType: "RECTANGLE",
    })
    expect(readState().version).toBeGreaterThan(0)

    act(() => {
      editor.zoomToLevel(2)
    })

    expect(readState().zoom).toBe(2)
  })
})
