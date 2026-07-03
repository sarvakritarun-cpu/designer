import { describe, expect, it, vi } from "vitest"

import { createEditor, type Editor } from "@open-pencil/core/editor"
import type { SceneNode, VectorNetwork } from "@open-pencil/core/scene-graph"

import {
  handleDrawMove,
  handleDrawUp,
  startShapeDraw,
  startTextTool,
} from "./draw"
import { getPointerCoords } from "./geometry"
import { createHitTestFns, resolveHit } from "./hit-test"
import { handleMoveMove, handleMoveUp } from "./move"
import {
  commitOpenPen,
  handlePenDragMove,
  handlePenUp,
  startPenInput,
} from "./pen"
import {
  commitResizePreview,
  scaleVectorNetworkForResize,
  tryStartResize,
} from "./resize"
import { calculateResizeRect } from "./resize/rect"
import { handleRotateMove, normalizeRotation } from "./rotation"
import type { DragDraw, DragMove, DragResize, DragRotate } from "./types"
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
      state: {
        currentPageId: "page",
        selectedIds: new Set(["a"]),
      },
      graph: {
        runPreviewUpdates: (fn: () => void) => fn(),
        getAbsolutePosition: vi.fn(() => ({ x: 10, y: 20 })),
        getChildren: vi.fn(() => []),
        getNode: vi.fn(() => ({
          height: 20,
          id: "a",
          parentId: "page",
          rotation: 0,
          width: 20,
          x: 10,
          y: 20,
        })),
        updateNodePositionPreview,
      },
      isTopLevel: vi.fn(() => true),
      requestRepaint: vi.fn(),
      setSnapGuides: vi.fn(),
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
      state: {
        currentPageId: "page",
        selectedIds: new Set(["a"]),
      },
      graph: {
        runPreviewUpdates: (fn: () => void) => fn(),
        getAbsolutePosition: vi.fn(() => ({ x: 10, y: 20 })),
        getChildren: vi.fn(() => []),
        getNode: vi.fn(() => ({
          height: 20,
          id: "a",
          parentId: "page",
          rotation: 0,
          width: 20,
          x: 10,
          y: 20,
        })),
        updateNodePositionPreview,
      },
      isTopLevel: vi.fn(() => true),
      requestRepaint: vi.fn(),
      setSnapGuides: vi.fn(),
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

  it("snaps movement previews and commits to sibling edges", () => {
    const editor = createEditor()
    const movingId = editor.createShape("RECTANGLE", 0, 0, 20, 20)
    editor.createShape("RECTANGLE", 100, 0, 50, 50)
    editor.select([movingId])
    const parentId =
      editor.graph.getNode(movingId)?.parentId ?? editor.state.currentPageId
    const drag: DragMove = {
      type: "move",
      startX: 0,
      startY: 0,
      currentX: 0,
      currentY: 0,
      startScreenX: 100,
      startScreenY: 100,
      dragStarted: false,
      originals: new Map([[movingId, { x: 0, y: 0, parentId }]]),
    }

    handleMoveMove(drag, 78, 0, 178, 100, editor)

    expect(editor.graph.getNode(movingId)?.x).toBe(80)
    expect(editor.state.snapGuides.length).toBeGreaterThan(0)

    handleMoveUp(drag, editor)

    expect(editor.graph.getNode(movingId)?.x).toBe(80)
    expect(editor.state.snapGuides).toEqual([])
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

describe("input draw behavior", () => {
  it("draws normalized bounds and commits create undo state", () => {
    const editor = createEditor()
    editor.setTool("RECTANGLE")

    const drag = startShapeDraw(10, 20, 1, editor)
    expect(drag).not.toBeNull()

    handleDrawMove(drag as DragDraw, 60, 80, false, editor)
    const node = editor.graph.getNode((drag as DragDraw).nodeId)
    expect(node?.type).toBe("RECTANGLE")
    expect(node).toMatchObject({ x: 10, y: 20, width: 50, height: 60 })

    handleDrawUp(drag as DragDraw, editor)
    expect(editor.state.activeTool).toBe("SELECT")

    editor.undoAction()
    expect(editor.graph.getNode((drag as DragDraw).nodeId)).toBeUndefined()
  })

  it("supports negative shift-constrained drawing", () => {
    const editor = createEditor()
    editor.setTool("ELLIPSE")
    const drag = startShapeDraw(100, 100, 1, editor) as DragDraw

    handleDrawMove(drag, 70, 40, true, editor)

    expect(editor.graph.getNode(drag.nodeId)).toMatchObject({
      x: 40,
      y: 40,
      width: 60,
      height: 60,
    })
  })

  it("defaults tiny click-created shapes to 100 by 100", () => {
    const editor = createEditor()
    editor.setTool("STAR")
    const drag = startShapeDraw(20, 30, 1, editor) as DragDraw

    handleDrawUp(drag, editor)

    expect(editor.graph.getNode(drag.nodeId)).toMatchObject({
      x: 20,
      y: 30,
      width: 100,
      height: 100,
    })
  })

  it("adopts nodes when committing a section draw", () => {
    const adoptNodesIntoSection = vi.fn()
    const editor = {
      graph: {
        getNode: () => ({
          id: "section",
          type: "SECTION",
          width: 30,
          height: 40,
        }),
      },
      adoptNodesIntoSection,
      commitResize: vi.fn(),
      undo: { commitBatch: vi.fn(), rollbackBatch: vi.fn() },
      setTool: vi.fn(),
      requestRender: vi.fn(),
    } as unknown as Editor

    handleDrawUp(
      {
        type: "draw",
        pointerId: 1,
        startX: 0,
        startY: 0,
        nodeId: "section",
      },
      editor
    )

    expect(adoptNodesIntoSection).toHaveBeenCalledWith("section")
  })

  it("starts text editing for the text tool", () => {
    const editor = createEditor()
    const nodeId = startTextTool(40, 50, editor)

    expect(editor.graph.getNode(nodeId)).toMatchObject({
      type: "TEXT",
      x: 40,
      y: 50,
      text: "",
    })
    expect([...editor.state.selectedIds]).toEqual([nodeId])
    expect(editor.state.editingTextId).toBe(nodeId)
    expect(editor.state.activeTool).toBe("SELECT")
  })
})

describe("input pen behavior", () => {
  it("starts and commits an open pen path", () => {
    const editor = createEditor()
    editor.setTool("PEN")

    startPenInput({ pointerId: 1 }, 10, 10, editor)
    startPenInput({ pointerId: 1 }, 60, 10, editor)

    expect(commitOpenPen(editor)).toBe(true)

    const [nodeId] = editor.state.selectedIds
    const node = editor.graph.getNode(nodeId)
    expect(node?.type).toBe("VECTOR")
    expect(node?.vectorNetwork?.vertices).toHaveLength(2)
    expect(node?.vectorNetwork?.regions).toHaveLength(0)
    expect(editor.state.activeTool).toBe("SELECT")
  })

  it("closes a pen path when pointer up follows pending close", () => {
    const editor = createEditor()
    editor.setTool("PEN")

    startPenInput({ pointerId: 1 }, 10, 10, editor)
    startPenInput({ pointerId: 1 }, 60, 10, editor)
    startPenInput({ pointerId: 1 }, 60, 60, editor)
    const closingDrag = startPenInput({ pointerId: 1 }, 12, 12, editor)

    expect(closingDrag?.startX).toBe(10)
    expect(editor.state.penState?.pendingClose).toBe(true)
    expect(handlePenUp(editor)).toBe(true)

    const [nodeId] = editor.state.selectedIds
    const node = editor.graph.getNode(nodeId)
    expect(node?.type).toBe("VECTOR")
    expect(node?.vectorNetwork?.regions).toHaveLength(1)
    expect(editor.state.penState).toBeNull()
  })

  it("applies modifier-aware pen tangent drags", () => {
    const editor = createEditor()
    editor.setTool("PEN")

    startPenInput({ pointerId: 1 }, 10, 10, editor)
    const drag = startPenInput({ pointerId: 1 }, 60, 10, editor)
    expect(drag).not.toBeNull()

    handlePenDragMove(
      drag!,
      90,
      40,
      false,
      { altKey: true, ctrlKey: false, metaKey: false },
      editor
    )

    expect(drag?.modifierMode).toBe("independent")
    expect(editor.state.penState?.dragTangent).toEqual({ x: 30, y: 30 })
    expect(editor.state.penState?.vertices[1].handleMirroring).toBe("NONE")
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
