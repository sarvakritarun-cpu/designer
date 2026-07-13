import { describe, expect, it, vi } from "vitest"

import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"
import { TextEditor } from "@open-pencil/core/text"

import { createTextEditActions } from "./editing"
import { createTextEditInput, handleTextSelectMove } from "./input"
import { createTextKeyDownHandler } from "./keyboard"

function textNode(overrides: Partial<SceneNode> = {}) {
  return {
    id: "text-1",
    type: "TEXT",
    parentId: "page",
    x: 10,
    y: 20,
    width: 160,
    height: 40,
    text: "Hello",
    styleRuns: [],
    fontWeight: 400,
    italic: false,
    textDecoration: "NONE",
    locked: false,
    ...overrides,
  } as SceneNode
}

function keyboardEvent(code: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    code,
    ...init,
  })
  const preventDefault = vi.spyOn(event, "preventDefault")
  return { event, preventDefault }
}

describe("text edit actions", () => {
  it("inserts text through the active core text editor and syncs the node", () => {
    const node = textNode({ text: "Hi" })
    const state = {
      nodeId: node.id,
      text: "Hi",
      cursor: 2,
      selectionAnchor: null,
      paragraph: null,
      textDirection: "LTR",
    }
    const rebuildParagraph = vi.fn()
    const editor = {
      state: { editingTextId: node.id },
      textEditor: {
        state,
        getSelectionRange: () => null,
        insert: (text: string) => {
          state.text = `${state.text.slice(0, state.cursor)}${text}${state.text.slice(state.cursor)}`
          state.cursor += text.length
        },
        rebuildParagraph,
      },
      graph: {
        getNode: () => node,
        updateNode: (_id: string, changes: Partial<SceneNode>) => {
          Object.assign(node, changes)
        },
      },
      requestRender: vi.fn(),
    } as unknown as Editor

    createTextEditActions(editor).insertText("!", node)

    expect(node.text).toBe("Hi!")
    expect(rebuildParagraph).toHaveBeenCalledWith(node)
    expect(editor.requestRender).toHaveBeenCalled()
  })

  it("deletes selected text and syncs style runs", () => {
    const node = textNode({ text: "Hello" })
    const state = {
      nodeId: node.id,
      text: "Hello",
      cursor: 4,
      selectionAnchor: 1 as number | null,
      paragraph: null,
      textDirection: "LTR",
    }
    const editor = {
      state: { editingTextId: node.id },
      textEditor: {
        state,
        getSelectionRange: () => [1, 4] as [number, number],
        delete: () => {
          state.text = "Ho"
          state.cursor = 1
          state.selectionAnchor = null
        },
        rebuildParagraph: vi.fn(),
      },
      graph: {
        getNode: () => node,
        updateNode: (_id: string, changes: Partial<SceneNode>) => {
          Object.assign(node, changes)
        },
      },
      requestRender: vi.fn(),
    } as unknown as Editor

    createTextEditActions(editor).deleteText(node, true)

    expect(node.text).toBe("Ho")
    expect(editor.requestRender).toHaveBeenCalled()
  })
})

describe("text edit keyboard behavior", () => {
  it("commits editing and refocuses the canvas on Escape", () => {
    const canvas = document.createElement("canvas")
    const commitTextEdit = vi.fn()
    const handler = createTextKeyDownHandler({
      editor: {
        textEditor: {},
        commitTextEdit,
      } as unknown as Editor,
      focusCanvas: () => canvas.focus(),
      getEditingNode: () => textNode(),
      isComposing: () => false,
      insertText: vi.fn(),
      deleteText: vi.fn(),
      resetBlink: vi.fn(),
      handleCopy: vi.fn(),
      handleCut: vi.fn(),
      handlePaste: vi.fn(),
      toggleBold: vi.fn(),
      toggleItalic: vi.fn(),
      toggleUnderline: vi.fn(),
    })
    const focus = vi.spyOn(canvas, "focus")
    const { event, preventDefault } = keyboardEvent("Escape")

    handler(event)

    expect(commitTextEdit).toHaveBeenCalled()
    expect(focus).toHaveBeenCalled()
    expect(preventDefault).toHaveBeenCalled()
  })

  it("routes meta formatting shortcuts to text formatting actions", () => {
    const toggleBold = vi.fn()
    const handler = createTextKeyDownHandler({
      editor: {
        textEditor: {},
      } as unknown as Editor,
      focusCanvas: vi.fn(),
      getEditingNode: () => textNode(),
      isComposing: () => false,
      insertText: vi.fn(),
      deleteText: vi.fn(),
      resetBlink: vi.fn(),
      handleCopy: vi.fn(),
      handleCut: vi.fn(),
      handlePaste: vi.fn(),
      toggleBold,
      toggleItalic: vi.fn(),
      toggleUnderline: vi.fn(),
    })
    const { event, preventDefault } = keyboardEvent("KeyB", {
      ctrlKey: true,
    })

    handler(event)

    expect(toggleBold).toHaveBeenCalled()
    expect(preventDefault).toHaveBeenCalled()
  })
})

describe("text edit input behavior", () => {
  it("sets a text cursor and starts a text selection drag inside edited text", () => {
    const node = textNode()
    const setCursorAt = vi.fn()
    const setDrag = vi.fn()
    const editor = {
      state: {
        editingTextId: node.id,
        currentPageId: "page",
        selectedIds: new Set([node.id]),
      },
      textEditor: {
        setCursorAt,
      },
      graph: {
        getNode: () => node,
        getAbsolutePosition: () => ({ x: 10, y: 20 }),
      },
      commitTextEdit: vi.fn(),
      requestRender: vi.fn(),
    } as unknown as Editor
    const input = createTextEditInput({
      editor,
      canvas: document.createElement("canvas"),
      hitTests: () =>
        ({
          hitTestInScope: () => null,
          hitTestSectionTitle: () => null,
          hitTestComponentLabel: () => null,
        }) as never,
      getClickCount: () => 1,
      wasSelectedBeforeClickSequence: () => false,
      setDrag,
    })

    expect(input.handleTextEditClick(30, 35, false, 7)).toBe(true)

    expect(setCursorAt).toHaveBeenCalledWith(20, 15, false)
    expect(setDrag).toHaveBeenCalledWith({
      type: "text-select",
      pointerId: 7,
      startX: 30,
      startY: 35,
    })
  })

  it("commits active text when clicking outside edited bounds", () => {
    const node = textNode()
    const commitTextEdit = vi.fn()
    const editor = {
      state: {
        editingTextId: node.id,
        currentPageId: "page",
        selectedIds: new Set([node.id]),
      },
      textEditor: {},
      graph: {
        getNode: () => node,
        getAbsolutePosition: () => ({ x: 10, y: 20 }),
      },
      commitTextEdit,
    } as unknown as Editor
    const input = createTextEditInput({
      editor,
      canvas: document.createElement("canvas"),
      hitTests: () =>
        ({
          hitTestInScope: () => null,
          hitTestSectionTitle: () => null,
          hitTestComponentLabel: () => null,
        }) as never,
      getClickCount: () => 1,
      wasSelectedBeforeClickSequence: () => false,
      setDrag: vi.fn(),
    })

    expect(input.handleTextEditClick(300, 300, false, 1)).toBe(false)
    expect(commitTextEdit).toHaveBeenCalled()
  })

  it("extends text selection during text-select drag", () => {
    const node = textNode()
    const setCursorAt = vi.fn()
    const editor = {
      state: { editingTextId: node.id },
      textEditor: { setCursorAt },
      graph: {
        getNode: () => node,
        getAbsolutePosition: () => ({ x: 10, y: 20 }),
      },
      requestRender: vi.fn(),
    } as unknown as Editor

    handleTextSelectMove(editor, 50, 60)

    expect(setCursorAt).toHaveBeenCalledWith(40, 40, true)
    expect(editor.requestRender).toHaveBeenCalled()
  })
})

describe("core text vertical alignment", () => {
  function createParagraph(height: number) {
    return {
      delete: vi.fn(),
      getGlyphPositionAtCoordinate: vi.fn(() => ({ pos: 2 })),
      getHeight: () => height,
      getLineMetrics: () => [{ height: 20, left: 4 }],
      getRectsForRange: vi.fn(() => [{ rect: [5, 10, 8, 30] }]),
    }
  }

  function createAlignedEditor(height: number, node: SceneNode) {
    const paragraph = createParagraph(height)
    const editor = new TextEditor({
      RectHeightStyle: { Max: 0 },
      RectWidthStyle: { Tight: 0 },
    } as never)
    editor.setRenderer({ buildParagraph: () => paragraph } as never)
    editor.start(node)
    return { editor, paragraph }
  }

  it.each([
    ["TOP", 0],
    ["CENTER", 80],
    ["BOTTOM", 160],
  ] as const)(
    "offsets %s-aligned text, caret, selection, and pointer hit testing",
    (textAlignVertical, offset) => {
      const node = textNode({
        height: 200,
        textAlignVertical,
      })
      const { editor, paragraph } = createAlignedEditor(40, node)

      expect(editor.state?.verticalOffset).toBe(offset)

      editor.setCursorAt(12, offset + 18)
      expect(paragraph.getGlyphPositionAtCoordinate).toHaveBeenLastCalledWith(
        12,
        18
      )

      expect(editor.getCaretRect()).toEqual({
        x: 5,
        y0: offset + 10,
        y1: offset + 30,
      })

      editor.selectAll()
      expect(editor.getSelectionRects()).toEqual([
        { x: 5, y: offset + 10, width: 3, height: 20 },
      ])
    }
  )

  it("clamps the vertical offset when text is taller than its container", () => {
    const { editor } = createAlignedEditor(
      240,
      textNode({ height: 200, textAlignVertical: "BOTTOM" })
    )

    expect(editor.state?.verticalOffset).toBe(0)
  })
})
