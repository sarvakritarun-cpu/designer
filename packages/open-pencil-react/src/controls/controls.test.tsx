import { act, renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { describe, expect, it } from "vitest"

import { createEditor } from "@open-pencil/core/editor"
import type { Color } from "@open-pencil/core/scene-graph"

import { OpenPencilProvider } from "../editor/context"
import { MIXED, useNodeProps } from "./node-props"
import { useAppearance } from "./appearance"
import { useFillControls } from "./fill"
import { usePosition } from "./position"
import { useTypography } from "./typography"
import { useColorVariableBinding } from "./color-variable-binding"

function wrapper(editor: ReturnType<typeof createEditor>) {
  return function TestWrapper({ children }: { children: ReactNode }) {
    return <OpenPencilProvider editor={editor}>{children}</OpenPencilProvider>
  }
}

function createSelectedRectangles() {
  const editor = createEditor()
  const first = editor.createShape("RECTANGLE", 0, 0, 100, 80)
  const second = editor.createShape("RECTANGLE", 20, 20, 120, 80)
  editor.select([first, second])
  return { editor, first, second }
}

describe("Phase 7 controls", () => {
  it("returns MIXED for conflicting selected node properties", () => {
    const { editor } = createSelectedRectangles()
    const { result } = renderHook(() => useNodeProps(), {
      wrapper: wrapper(editor),
    })

    expect(result.current.active).toBe(true)
    expect(result.current.isMulti).toBe(true)
    expect(result.current.merged("height")).toBe(80)
    expect(result.current.merged("width")).toBe(MIXED)
  })

  it("updates position across the full selection with undo", () => {
    const { editor, first, second } = createSelectedRectangles()
    const { result } = renderHook(() => usePosition(), {
      wrapper: wrapper(editor),
    })

    act(() => result.current.updateProp("x", 48))

    expect(editor.getNode(first)?.x).toBe(48)
    expect(editor.getNode(second)?.x).toBe(48)

    act(() => editor.undoAction())

    expect(editor.getNode(first)?.x).toBe(0)
    expect(editor.getNode(second)?.x).toBe(20)
  })

  it("updates appearance and first solid fill", () => {
    const editor = createEditor()
    const id = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    editor.select([id])
    const { result: appearance } = renderHook(() => useAppearance(), {
      wrapper: wrapper(editor),
    })
    const { result: fills } = renderHook(() => useFillControls(), {
      wrapper: wrapper(editor),
    })
    const color: Color = { a: 1, b: 0.1, g: 0.2, r: 0.3 }

    act(() => appearance.current.updateOpacity(42))
    act(() => appearance.current.updateCornerProp("cornerRadius", 12))
    act(() => fills.current.setSolidColor(0, color))

    const node = editor.getNode(id)
    expect(node?.opacity).toBe(0.42)
    expect(node?.cornerRadius).toBe(12)
    expect(node?.fills[0]).toMatchObject({ color, type: "SOLID" })
  })

  it("exposes typography formatting controls for text nodes", () => {
    const editor = createEditor()
    const id = editor.createShape("TEXT", 0, 0, 120, 40)
    editor.select([id])
    const { result } = renderHook(() => useTypography(), {
      wrapper: wrapper(editor),
    })

    act(() => result.current.toggleBold())
    act(() => result.current.toggleItalic())
    act(() => result.current.toggleDecoration("UNDERLINE"))

    const node = editor.getNode(id)
    expect(node?.fontWeight).toBe(700)
    expect(node?.italic).toBe(true)
    expect(node?.textDecoration).toBe("UNDERLINE")
  })

  it("updates horizontal and vertical text alignment with undo and redo", () => {
    const editor = createEditor()
    const id = editor.createShape("TEXT", 0, 0, 240, 120)
    editor.select([id])
    editor.undo.clear()
    const { result } = renderHook(() => useTypography(), {
      wrapper: wrapper(editor),
    })

    expect(result.current.textAlignHorizontal).toBe("LEFT")
    expect(result.current.textAlignVertical).toBe("TOP")

    act(() => result.current.setAlign("JUSTIFIED"))
    act(() => result.current.setVerticalAlign("BOTTOM"))
    expect(editor.getNode(id)).toMatchObject({
      textAlignHorizontal: "JUSTIFIED",
      textAlignVertical: "BOTTOM",
    })

    act(() => editor.undoAction())
    expect(editor.getNode(id)?.textAlignVertical).toBe("TOP")
    expect(editor.getNode(id)?.textAlignHorizontal).toBe("JUSTIFIED")
    act(() => editor.undoAction())
    expect(editor.getNode(id)?.textAlignHorizontal).toBe("LEFT")
    act(() => editor.redoAction())
    expect(editor.getNode(id)?.textAlignHorizontal).toBe("JUSTIFIED")
  })

  it("does not add undo entries when text alignment is unchanged", () => {
    const editor = createEditor()
    const id = editor.createShape("TEXT", 0, 0, 240, 120)
    editor.select([id])
    editor.undo.clear()
    const { result } = renderHook(() => useTypography(), {
      wrapper: wrapper(editor),
    })

    act(() => result.current.setAlign("LEFT"))
    act(() => result.current.setVerticalAlign("TOP"))

    expect(editor.undo.canUndo).toBe(false)
  })

  it("aligns only text layers in mixed selections and restores mixed values atomically", () => {
    const editor = createEditor()
    const first = editor.createShape("TEXT", 0, 0, 240, 120)
    const second = editor.createShape("TEXT", 280, 0, 240, 120)
    const rectangle = editor.createShape("RECTANGLE", 0, 160, 240, 120)
    editor.updateNode(second, {
      textAlignHorizontal: "RIGHT",
      textAlignVertical: "BOTTOM",
    })
    editor.select([first, rectangle, second])
    editor.undo.clear()
    const { result } = renderHook(() => useTypography(), {
      wrapper: wrapper(editor),
    })

    expect(result.current.textAlignHorizontal).toBe(MIXED)
    expect(result.current.textAlignVertical).toBe(MIXED)
    expect(result.current.textNodes.map((node) => node.id)).toEqual([
      first,
      second,
    ])

    act(() => result.current.setAlign("CENTER"))
    expect(editor.getNode(first)?.textAlignHorizontal).toBe("CENTER")
    expect(editor.getNode(second)?.textAlignHorizontal).toBe("CENTER")
    expect(editor.getNode(rectangle)?.textAlignHorizontal).toBe("LEFT")

    act(() => editor.undoAction())
    expect(editor.getNode(first)?.textAlignHorizontal).toBe("LEFT")
    expect(editor.getNode(second)?.textAlignHorizontal).toBe("RIGHT")
    expect(editor.undo.canUndo).toBe(false)
  })

  it("keeps alignment available for empty, auto-resizing, and actively edited text", () => {
    const editor = createEditor()
    const id = editor.createShape("TEXT", 0, 0, 240, 120)
    editor.updateNode(id, { text: "", textAutoResize: "WIDTH_AND_HEIGHT" })
    editor.select([id])
    editor.state.editingTextId = id
    const { result } = renderHook(() => useTypography(), {
      wrapper: wrapper(editor),
    })

    act(() => result.current.setAlign("RIGHT"))
    act(() => result.current.setVerticalAlign("CENTER"))

    expect(editor.getNode(id)).toMatchObject({
      textAlignHorizontal: "RIGHT",
      textAlignVertical: "CENTER",
    })
  })

  it("binds and unbinds color variables for a selected node path", () => {
    const editor = createEditor()
    const id = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    editor.select([id])
    const { result } = renderHook(
      () => useColorVariableBinding({ path: "fills/0/color" }),
      { wrapper: wrapper(editor) }
    )

    act(() => {
      result.current.createColorVariable("Brand", { a: 1, b: 1, g: 0, r: 0 })
    })

    expect(
      result.current.editor.getNode(id)?.boundVariables["fills/0/color"]
    ).toBeTruthy()

    act(() => result.current.unbind())

    expect(
      result.current.editor.getNode(id)?.boundVariables["fills/0/color"]
    ).toBeUndefined()
  })
})
