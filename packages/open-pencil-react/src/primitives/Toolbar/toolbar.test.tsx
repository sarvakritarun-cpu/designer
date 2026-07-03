import { describe, expect, it } from "vitest"

import type { EditorToolDef } from "@open-pencil/core/editor"

import { renderHook } from "@testing-library/react"
import { useToolbarState } from "./useToolbarState"

const selectTool = {
  key: "SELECT",
  label: "Select",
  shortcut: "V",
} satisfies EditorToolDef
const shapeTool = {
  key: "RECTANGLE",
  label: "Shape",
  shortcut: "R",
  flyout: ["ELLIPSE", "POLYGON"],
} satisfies EditorToolDef

describe("useToolbarState", () => {
  it("detects active direct and flyout tools", () => {
    const { result } = renderHook(() => useToolbarState())

    expect(result.current.isActive(selectTool, "SELECT")).toBe(true)
    expect(result.current.isActive(shapeTool, "ELLIPSE")).toBe(true)
    expect(result.current.activeKeyForTool(shapeTool, "POLYGON")).toBe(
      "POLYGON"
    )
  })

  it("pages mobile categories", () => {
    const { result, rerender } = renderHook(() => useToolbarState())

    expect(result.current.hasPrev).toBe(false)
    result.current.goNext()
    rerender()

    expect(result.current.mobileCategory).toBe(1)
    expect(result.current.hasPrev).toBe(true)
    expect(result.current.slideDirection).toBe(1)
  })
})
