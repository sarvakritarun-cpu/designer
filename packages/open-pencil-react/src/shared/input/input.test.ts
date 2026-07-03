import { describe, expect, it, vi } from "vitest"

import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode, VectorNetwork } from "@open-pencil/core/scene-graph"

import { getPointerCoords } from "./geometry"
import { createHitTestFns, resolveHit } from "./hit-test"
import { handleMoveMove } from "./move"
import {
  commitResizePreview,
  scaleVectorNetworkForResize,
  tryStartResize,
} from "./resize"
import { calculateResizeRect } from "./resize/rect"
import { handleRotateMove, normalizeRotation } from "./rotation"
import type { DragMove, DragResize, DragRotate } from "./types"
import { normalizeWheelDelta, wheelZoomDelta } from "./wheel"

type UndoEntry = {
  label: string
  forward: () => void
  inverse: () => void
}

function vectorNetwork(width: number, height: number): VectorNetwork {
  return {
    vertices: [
      { x: 0, y: 0 },
      { x: width, y: height },
    ],
    segments: [
      {
        start: 0,
        end: 1,
        tangentStart: { x: width / 4, y: height / 4 },
        tangentEnd: { x: width / 2, y: height / 2 },
      },
    ],
    regions: [{ windingRule: "NONZERO", loops: [[0]] }],
  }
}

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

describe("input resize behavior", () => {
  it("calculates corner resize deltas", () => {
    expect(
      calculateResizeRect(
        "se",
        { x: 10, y: 20, width: 100, height: 50 },
        25,
        10,
        false
      )
    ).toEqual({ x: 10, y: 20, width: 125, height: 60 })
  })

  it("normalizes inverted side resize deltas", () => {
    expect(
      calculateResizeRect(
        "w",
        { x: 10, y: 20, width: 100, height: 50 },
        140,
        0,
        false
      )
    ).toEqual({ x: 110, y: 20, width: 40, height: 50 })
  })

  it("preserves aspect ratio when resize is constrained", () => {
    expect(
      calculateResizeRect(
        "se",
        { x: 10, y: 20, width: 100, height: 50 },
        50,
        5,
        true
      )
    ).toEqual({ x: 10, y: 20, width: 150, height: 75 })
  })

  it("scales vector vertices and tangents", () => {
    const scaled = scaleVectorNetworkForResize(
      vectorNetwork(100, 50),
      100,
      50,
      200,
      100
    )

    expect(scaled?.vertices[1]).toEqual({ x: 200, y: 100 })
    expect(scaled?.segments[0].tangentStart).toEqual({ x: 50, y: 25 })
    expect(scaled?.segments[0].tangentEnd).toEqual({ x: 100, y: 50 })
  })

  it("commits grouped resize as one undoable snapshot", () => {
    const nodes = new Map<string, Partial<SceneNode>>([
      [
        "parent",
        {
          id: "parent",
          x: 10,
          y: 20,
          width: 150,
          height: 80,
          vectorNetwork: vectorNetwork(150, 80),
        },
      ],
      [
        "child",
        {
          id: "child",
          x: 8,
          y: 10,
          width: 30,
          height: 16,
          vectorNetwork: vectorNetwork(30, 16),
        },
      ],
    ])
    const entries: UndoEntry[] = []
    const updateNode = vi.fn((id: string, changes: Partial<SceneNode>) => {
      Object.assign(nodes.get(id) ?? {}, changes)
    })
    const editor = {
      graph: {
        getNode: (id: string) => nodes.get(id) as SceneNode | undefined,
        updateNodePreview: updateNode,
      },
      updateNode,
      pushUndoEntry: (entry: UndoEntry) => entries.push(entry),
      requestRepaint: vi.fn(),
      renderer: {
        invalidateVectorPath: vi.fn(),
      },
    } as unknown as Editor
    const drag: DragResize = {
      type: "resize",
      pointerId: 1,
      cursor: "nwse-resize",
      handle: "se",
      startX: 0,
      startY: 0,
      origRect: { x: 10, y: 20, width: 100, height: 50 },
      nodeId: "parent",
      origVectorNetwork: vectorNetwork(100, 50),
      origChildren: new Map([
        [
          "child",
          {
            x: 5,
            y: 6,
            width: 20,
            height: 10,
            vectorNetwork: vectorNetwork(20, 10),
          },
        ],
      ]),
    }

    commitResizePreview(drag, editor)

    expect(entries).toHaveLength(1)
    expect(entries[0].label).toBe("Resize")
    expect(nodes.get("parent")?.width).toBe(150)
    expect(nodes.get("child")?.width).toBe(30)

    entries[0].inverse()
    expect(nodes.get("parent")?.width).toBe(100)
    expect(nodes.get("parent")?.vectorNetwork?.vertices[1].x).toBe(100)
    expect(nodes.get("child")?.width).toBe(20)

    entries[0].forward()
    expect(nodes.get("parent")?.width).toBe(150)
    expect(nodes.get("child")?.width).toBe(30)
  })

  it("does not start resizing locked selected nodes", () => {
    const editor = {
      state: {
        selectedIds: new Set(["locked"]),
        zoom: 1,
      },
      graph: {
        getNode: vi.fn(() => ({
          id: "locked",
          locked: true,
        })),
      },
    } as unknown as Editor

    expect(tryStartResize(10, 20, 1, editor)).toBeNull()
  })
})

describe("input rotation behavior", () => {
  it("normalizes rotation to the editor range", () => {
    expect(normalizeRotation(190)).toBe(-170)
    expect(normalizeRotation(-190)).toBe(170)
  })

  it("snaps rotation previews while shift is held", () => {
    const setRotationPreview = vi.fn()
    const editor = {
      setRotationPreview,
    } as unknown as Editor
    const drag: DragRotate = {
      type: "rotate",
      pointerId: 1,
      cursor: "grab",
      nodeId: "a",
      centerX: 0,
      centerY: 0,
      startAngle: 0,
      origRotation: 0,
    }

    handleRotateMove(
      drag,
      Math.cos(Math.PI / 4),
      Math.sin(Math.PI / 4),
      true,
      editor
    )

    expect(setRotationPreview).toHaveBeenCalledWith({
      nodeId: "a",
      angle: 45,
    })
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
