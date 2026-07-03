import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { createEditor } from "@open-pencil/core/editor"

import { OpenPencilProvider } from "../context"
import { useEditorCommands } from "./use"

describe("useEditorCommands", () => {
  it("disables selection commands with no selection", () => {
    const editor = createEditor()
    const { result } = renderHook(() => useEditorCommands(), {
      wrapper: ({ children }) => (
        <OpenPencilProvider editor={editor}>{children}</OpenPencilProvider>
      ),
    })

    expect(result.current.getCommand("selection.delete").enabled).toBe(false)
    expect(result.current.getCommand("view.zoomFit").enabled).toBe(true)
  })

  it("runs enabled selection commands", () => {
    const editor = createEditor()
    editor.createShape("RECTANGLE", 0, 0, 100, 100)
    editor.selectAll()

    const { result } = renderHook(() => useEditorCommands(), {
      wrapper: ({ children }) => (
        <OpenPencilProvider editor={editor}>{children}</OpenPencilProvider>
      ),
    })

    expect(result.current.runCommand("selection.delete")).toBe(true)
    expect(editor.getSelectedNodes()).toHaveLength(0)
  })
})
