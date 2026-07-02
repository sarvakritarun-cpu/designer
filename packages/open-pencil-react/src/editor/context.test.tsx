import { render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import type { Editor } from "@open-pencil/core/editor"
import { createEditor } from "@open-pencil/core/editor"

import { OpenPencilProvider, useEditor } from "./context"
import { useEditorEvent } from "./events"

describe("OpenPencilProvider", () => {
  it("provides the editor to descendants", () => {
    const editor = createEditor()
    let capturedEditor: Editor | null = null

    function Probe() {
      capturedEditor = useEditor()
      return null
    }

    render(
      <OpenPencilProvider editor={editor}>
        <Probe />
      </OpenPencilProvider>
    )

    expect(capturedEditor).toBe(editor)
  })

  it("throws when useEditor is called outside the provider", () => {
    function Probe() {
      useEditor()
      return null
    }

    expect(() => render(<Probe />)).toThrow(
      "[open-pencil-react] useEditor() called outside OpenPencilProvider"
    )
  })

  it("cleans up editor event subscriptions on unmount", () => {
    const stop = vi.fn()
    const onEditorEvent = vi.fn(() => stop)
    const editor = { onEditorEvent } as unknown as Editor

    function Probe() {
      useEditorEvent("selection:changed", vi.fn())
      return null
    }

    const { unmount } = render(
      <OpenPencilProvider editor={editor}>
        <Probe />
      </OpenPencilProvider>
    )

    expect(onEditorEvent).toHaveBeenCalledTimes(1)
    unmount()
    expect(stop).toHaveBeenCalledTimes(1)
  })
})
