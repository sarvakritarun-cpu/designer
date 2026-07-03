import { describe, expect, it, vi } from "vitest"

import type { Editor } from "@open-pencil/core/editor"

import { getPointerCoords } from "./geometry"
import { createHitTestFns, resolveHit } from "./hit-test"
import { handleMoveMove } from "./move"
import type { DragMove } from "./types"
import { normalizeWheelDelta, wheelZoomDelta } from "./wheel"

describe("input geometry", () => {
  it("normalizes screen coordinates through the canvas rect", () => {
    const canvas = document.createElement("canvas")
    canvas.getBoundingClientRect = () =>
      ({
        left: 20,
        top: 30,
        right: 420,
        bottom: 330,
        width: 400,
        height: 300,
        x: 20,
        y: 30,
        toJSON: () => ({}),
      }) as DOMRect
    const editor = {
      screenToCanvas: (sx: number, sy: number) => ({
        x: (sx - 10) / 2,
        y: (sy - 20) / 2,
      }),
    } as unknown as Editor

    const coords = getPointerCoords(
      { clientX: 120, clientY: 230 },
      canvas,
      editor
    )

    expect(coords).toEqual({ sx: 100, sy: 200, cx: 45, cy: 90 })
  })
})

describe("input hit testing", () => {
  it("prefers renderer label hits over graph hits", () => {
    const labelNode = { id: "label" }
    const graphNode = { id: "graph" }
    const editor = {
      state: {
        currentPageId: "page",
        enteredContainerId: null,
      },
      graph: {
        hitTest: vi.fn(() => graphNode),
        hitTestDeep: vi.fn(() => graphNode),
      },
    } as unknown as Editor

    const fns = createHitTestFns(editor, {
      hitTestFrameTitle: () => labelNode as never,
    })

    expect(resolveHit(10, 20, editor, fns)).toBe(labelNode)
    expect(editor.graph.hitTest).not.toHaveBeenCalled()
  })

  it("exits an entered container when clicking outside its bounds", () => {
    const outsideNode = { id: "outside" }
    const editor = {
      state: {
        currentPageId: "page",
        enteredContainerId: "frame",
      },
      graph: {
        getNode: vi.fn((id: string) =>
          id === "frame"
            ? { id, x: 0, y: 0, width: 100, height: 100, rotation: 0 }
            : undefined
        ),
        getAbsolutePosition: vi.fn(() => ({ x: 0, y: 0 })),
        hitTest: vi
          .fn()
          .mockReturnValueOnce(null)
          .mockReturnValueOnce(outsideNode),
        hitTestDeep: vi.fn(),
      },
      clearSelection: vi.fn(),
      exitContainer: vi.fn(() => {
        editor.state.enteredContainerId = null
      }),
    } as unknown as Editor

    const fns = createHitTestFns(editor)

    expect(resolveHit(150, 150, editor, fns)).toBe(outsideNode)
    expect(editor.exitContainer).toHaveBeenCalledTimes(1)
  })
})

describe("input move behavior", () => {
  it("does not preview movement before the drag threshold", () => {
    const updateNodePositionPreview = vi.fn()
    const editor = {
      graph: {
        runPreviewUpdates: (fn: () => void) => fn(),
        updateNodePositionPreview,
      },
      requestRepaint: vi.fn(),
    } as unknown as Editor
    const drag: DragMove = {
      type: "move",
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0,
      startScreenX: 100,
      startScreenY: 100,
      dragStarted: false,
      originals: new Map([["a", { x: 10, y: 20, parentId: "page" }]]),
    }

    handleMoveMove(drag, 1, 1, 101, 101, editor)

    expect(drag.dragStarted).toBe(false)
    expect(updateNodePositionPreview).not.toHaveBeenCalled()
  })

  it("previews movement after the drag threshold", () => {
    const updateNodePositionPreview = vi.fn()
    const editor = {
      graph: {
        runPreviewUpdates: (fn: () => void) => fn(),
        updateNodePositionPreview,
      },
      requestRepaint: vi.fn(),
    } as unknown as Editor
    const drag: DragMove = {
      type: "move",
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0,
      startScreenX: 100,
      startScreenY: 100,
      dragStarted: false,
      originals: new Map([["a", { x: 10, y: 20, parentId: "page" }]]),
    }

    handleMoveMove(drag, 8.4, 4.2, 108, 104, editor)

    expect(drag.dragStarted).toBe(true)
    expect(updateNodePositionPreview).toHaveBeenCalledWith("a", 18, 24)
  })
})

describe("input wheel behavior", () => {
  it("normalizes line wheel events to pixels", () => {
    const event = new WheelEvent("wheel", {
      deltaX: 2,
      deltaY: 3,
      deltaMode: WheelEvent.DOM_DELTA_LINE,
    })

    expect(normalizeWheelDelta(event)).toEqual({ dx: 80, dy: 120 })
  })

  it("creates a positive zoom delta for upward wheel movement", () => {
    const event = new WheelEvent("wheel", {
      deltaY: -100,
      deltaMode: WheelEvent.DOM_DELTA_PIXEL,
    })

    expect(wheelZoomDelta(event)).toBeGreaterThan(0)
  })
})
