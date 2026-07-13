import { describe, expect, it } from "vitest"

import {
  TransformMatrix,
  createEditor,
  getWorldMatrix,
} from "@open-pencil/core"

import {
  alignSelection,
  distributeSelection,
  distributionCapability,
  getAlignmentCapability,
} from "./engine"

function bounds(editor: ReturnType<typeof createEditor>, id: string) {
  const node = editor.getNode(id)
  if (!node) {
    throw new Error(`Missing node: ${id}`)
  }
  const points = TransformMatrix.mapPoints(getWorldMatrix(node, editor.graph), [
    0,
    0,
    node.width,
    0,
    node.width,
    node.height,
    0,
    node.height,
  ])
  const xs = [points[0], points[2], points[4], points[6]]
  const ys = [points[1], points[3], points[5], points[7]]
  const left = Math.min(...xs)
  const right = Math.max(...xs)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)
  return {
    bottom,
    centerX: (left + right) / 2,
    centerY: (top + bottom) / 2,
    left,
    right,
    top,
  }
}

function expectClose(actual: number, expected: number) {
  expect(actual).toBeCloseTo(expected, 6)
}

describe("alignment engine", () => {
  it("aligns a single node to every parent edge and center", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 100, 80, 300, 200)
    const child = editor.createShape("RECTANGLE", 40, 30, 60, 40, frame)

    alignSelection(editor, [child], "parent", "left")
    expectClose(editor.getNode(child)!.x, 0)
    alignSelection(editor, [child], "parent", "horizontal-center")
    expectClose(editor.getNode(child)!.x, 120)
    alignSelection(editor, [child], "parent", "right")
    expectClose(editor.getNode(child)!.x, 240)
    alignSelection(editor, [child], "parent", "top")
    expectClose(editor.getNode(child)!.y, 0)
    alignSelection(editor, [child], "parent", "vertical-center")
    expectClose(editor.getNode(child)!.y, 80)
    alignSelection(editor, [child], "parent", "bottom")
    expectClose(editor.getNode(child)!.y, 160)
  })

  it("uses transformed visual geometry for rotated children", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 0, 0, 300, 200)
    const child = editor.createShape("RECTANGLE", 80, 50, 100, 40, frame)
    editor.updateNode(child, { rotation: 45 })

    alignSelection(editor, [child], "parent", "left")

    expectClose(bounds(editor, child).left, bounds(editor, frame).left)
  })

  it("aligns flipped and zero-size layers without producing invalid values", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 20, 30, 320, 180)
    const flipped = editor.createShape("RECTANGLE", 90, 40, 70, 50, frame)
    const zeroSize = editor.createShape("RECTANGLE", 40, 60, 0, 0, frame)
    editor.updateNode(flipped, { flipX: true, flipY: true, rotation: 25 })

    alignSelection(editor, [flipped], "parent", "right")
    alignSelection(editor, [zeroSize], "parent", "vertical-center")

    expectClose(bounds(editor, flipped).right, bounds(editor, frame).right)
    expect(Number.isFinite(editor.getNode(zeroSize)!.x)).toBe(true)
    expectClose(editor.getNode(zeroSize)!.y, 90)
  })

  it("uses parent-local axes when the parent itself is rotated", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 200, 140, 300, 180)
    editor.updateNode(frame, { rotation: 32 })
    const child = editor.createShape("RECTANGLE", 30, 40, 60, 50, frame)

    alignSelection(editor, [child], "parent", "right")
    alignSelection(editor, [child], "parent", "bottom")

    expectClose(editor.getNode(child)!.x, 240)
    expectClose(editor.getNode(child)!.y, 130)
  })

  it("supports text nodes and automatic parent reference", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 50, 70, 360, 220)
    const text = editor.createShape("TEXT", 80, 50, 140, 40, frame)
    editor.updateNode(text, { text: "Alignment" })

    const result = alignSelection(editor, [text], "auto", "horizontal-center")

    expect(result.resolvedReference).toBe("parent")
    expectClose(editor.getNode(text)!.x, 110)
  })

  it("aligns multiple nodes to selection bounds", () => {
    const editor = createEditor()
    const first = editor.createShape("RECTANGLE", 40, 30, 50, 40)
    const second = editor.createShape("ELLIPSE", 180, 90, 80, 50)

    alignSelection(editor, [first, second], "selection", "left")

    expectClose(bounds(editor, first).left, bounds(editor, second).left)
  })

  it("uses selection bounds automatically for multiple layers", () => {
    const editor = createEditor()
    const first = editor.createShape("RECTANGLE", 20, 30, 50, 40)
    const second = editor.createShape("ELLIPSE", 190, 120, 80, 70)

    const result = alignSelection(editor, [first, second], "auto", "bottom")

    expect(result.resolvedReference).toBe("selection")
    expectClose(bounds(editor, first).bottom, bounds(editor, second).bottom)
  })

  it("keeps the last-selected key object stationary", () => {
    const editor = createEditor()
    const moving = editor.createShape("RECTANGLE", 20, 20, 40, 40)
    const key = editor.createShape("RECTANGLE", 160, 100, 80, 60)
    const keyBefore = editor.getNode(key)!

    const result = alignSelection(
      editor,
      [moving, key],
      "key-object",
      "vertical-center"
    )

    expect(result.keyObjectId).toBe(key)
    expect(editor.getNode(key)).toMatchObject({
      x: keyBefore.x,
      y: keyBefore.y,
    })
    expectClose(bounds(editor, moving).centerY, bounds(editor, key).centerY)
  })

  it("uses an explicitly requested key object regardless of selection order", () => {
    const editor = createEditor()
    const key = editor.createShape("RECTANGLE", 40, 60, 80, 50)
    const moving = editor.createShape("ELLIPSE", 220, 140, 60, 40)
    const keyBefore = editor.getNode(key)!

    const result = alignSelection(
      editor,
      [key, moving],
      "key-object",
      "left",
      key
    )

    expect(result.keyObjectId).toBe(key)
    expect(editor.getNode(key)).toMatchObject({
      x: keyBefore.x,
      y: keyBefore.y,
    })
    expectClose(bounds(editor, moving).left, bounds(editor, key).left)
  })

  it("moves a multi-selection as one group inside its common parent", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 100, 100, 400, 250)
    const first = editor.createShape("RECTANGLE", 40, 30, 60, 40, frame)
    const second = editor.createShape("RECTANGLE", 150, 90, 80, 50, frame)
    const gapBefore = editor.getNode(second)!.x - editor.getNode(first)!.x

    alignSelection(editor, [first, second], "parent", "right")

    expectClose(editor.getNode(second)!.x - editor.getNode(first)!.x, gapBefore)
    expectClose(
      Math.max(bounds(editor, first).right, bounds(editor, second).right),
      bounds(editor, frame).right
    )
  })

  it("converts world movement through different rotated parents", () => {
    const editor = createEditor()
    const firstParent = editor.createShape("FRAME", 100, 100, 200, 200)
    const secondParent = editor.createShape("FRAME", 500, 120, 240, 220)
    editor.updateNode(secondParent, { rotation: 20 })
    const first = editor.createShape("RECTANGLE", 20, 30, 50, 40, firstParent)
    const second = editor.createShape("RECTANGLE", 80, 90, 70, 50, secondParent)

    alignSelection(editor, [first, second], "selection", "top")

    expectClose(bounds(editor, first).top, bounds(editor, second).top)
  })

  it("distributes equal visual gaps while keeping endpoints fixed", () => {
    const editor = createEditor()
    const first = editor.createShape("RECTANGLE", 10, 20, 30, 40)
    const middle = editor.createShape("RECTANGLE", 80, 20, 50, 40)
    const last = editor.createShape("RECTANGLE", 260, 20, 40, 40)
    const firstBefore = editor.getNode(first)!.x
    const lastBefore = editor.getNode(last)!.x

    distributeSelection(editor, [first, middle, last], "horizontal")

    const firstBounds = bounds(editor, first)
    const middleBounds = bounds(editor, middle)
    const lastBounds = bounds(editor, last)
    expectClose(
      middleBounds.left - firstBounds.right,
      lastBounds.left - middleBounds.right
    )
    expectClose(editor.getNode(first)!.x, firstBefore)
    expectClose(editor.getNode(last)!.x, lastBefore)
  })

  it("distributes vertical spacing across transformed layers and parents", () => {
    const editor = createEditor()
    const rotatedParent = editor.createShape("FRAME", 300, 80, 220, 240)
    editor.updateNode(rotatedParent, { rotation: 12 })
    const first = editor.createShape("RECTANGLE", 20, 20, 50, 30)
    const middle = editor.createShape("ELLIPSE", 30, 100, 70, 45)
    const last = editor.createShape("RECTANGLE", 80, 170, 50, 35, rotatedParent)

    distributeSelection(editor, [last, first, middle], "vertical")

    const ordered = [first, middle, last]
      .map((id) => bounds(editor, id))
      .sort((a, b) => a.top - b.top)
    expectClose(
      ordered[1].top - ordered[0].bottom,
      ordered[2].top - ordered[1].bottom
    )
  })

  it("handles overlapping endpoints by distributing an equal negative gap", () => {
    const editor = createEditor()
    const first = editor.createShape("RECTANGLE", 0, 0, 120, 40)
    const middle = editor.createShape("RECTANGLE", 40, 0, 100, 40)
    const last = editor.createShape("RECTANGLE", 100, 0, 120, 40)

    distributeSelection(editor, [first, middle, last], "horizontal")

    const firstBounds = bounds(editor, first)
    const middleBounds = bounds(editor, middle)
    const lastBounds = bounds(editor, last)
    expectClose(
      middleBounds.left - firstBounds.right,
      lastBounds.left - middleBounds.right
    )
  })

  it("creates one undo step and restores exact positions", () => {
    const editor = createEditor()
    const first = editor.createShape("RECTANGLE", 20, 30, 40, 40)
    const second = editor.createShape("RECTANGLE", 180, 120, 60, 50)
    const before = [editor.getNode(first)!.x, editor.getNode(second)!.x]

    alignSelection(editor, [first, second], "selection", "right")
    expect(editor.undo.canUndo).toBe(true)
    editor.undoAction()
    expect([editor.getNode(first)!.x, editor.getNode(second)!.x]).toEqual(
      before
    )
    editor.redoAction()
    expectClose(bounds(editor, first).right, bounds(editor, second).right)
  })

  it("does not create undo history for a no-op", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 0, 0, 200, 100)
    const child = editor.createShape("RECTANGLE", 0, 10, 40, 40, frame)
    editor.undo.clear()

    const result = alignSelection(editor, [child], "parent", "left")

    expect(result.changedIds).toEqual([])
    expect(editor.undo.canUndo).toBe(false)
  })

  it("rejects mixed parents for parent alignment", () => {
    const editor = createEditor()
    const firstParent = editor.createShape("FRAME", 0, 0, 200, 200)
    const secondParent = editor.createShape("FRAME", 300, 0, 200, 200)
    const first = editor.createShape("RECTANGLE", 0, 0, 20, 20, firstParent)
    const second = editor.createShape("RECTANGLE", 0, 0, 20, 20, secondParent)

    const capability = getAlignmentCapability(editor, [first, second], "parent")

    expect(capability.enabled).toBe(false)
    expect(capability.reason).toContain("common parent")
  })

  it("ignores stale selection ids and uses the last valid layer as key", () => {
    const editor = createEditor()
    const moving = editor.createShape("RECTANGLE", 20, 30, 40, 50)
    const key = editor.createShape("RECTANGLE", 160, 100, 60, 70)

    const result = alignSelection(
      editor,
      ["deleted-layer", moving, key, "another-deleted-layer"],
      "key-object",
      "right"
    )

    expect(result.keyObjectId).toBe(key)
    expectClose(bounds(editor, moving).right, bounds(editor, key).right)
  })

  it("deduplicates ids supplied through the headless API", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 0, 0, 200, 120)
    const child = editor.createShape("RECTANGLE", 30, 20, 40, 30, frame)

    const result = alignSelection(
      editor,
      [child, child, child],
      "auto",
      "right"
    )

    expect(result.resolvedReference).toBe("parent")
    expect(result.changedIds).toEqual([child])
    expectClose(editor.getNode(child)!.x, 160)
  })

  it("rejects locked, nested, and auto-layout-controlled moving nodes", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 0, 0, 300, 200)
    const child = editor.createShape("RECTANGLE", 20, 20, 40, 40, frame)
    editor.updateNode(child, { locked: true })
    expect(getAlignmentCapability(editor, [child], "parent").reason).toContain(
      "Unlock"
    )

    editor.updateNode(child, { locked: false })
    expect(
      getAlignmentCapability(editor, [frame, child], "selection").reason
    ).toContain("descendant")

    editor.updateNode(frame, { layoutMode: "HORIZONTAL" })
    editor.updateNode(child, { layoutPositioning: "AUTO" })
    expect(getAlignmentCapability(editor, [child], "parent").reason).toContain(
      "absolute positioning"
    )
  })

  it("treats a layer inside a locked ancestor as locked", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 0, 0, 300, 200)
    const child = editor.createShape("RECTANGLE", 20, 20, 40, 40, frame)
    editor.updateNode(frame, { locked: true })

    expect(getAlignmentCapability(editor, [child], "parent").reason).toContain(
      "Unlock"
    )
  })

  it("allows a locked key object because it does not move", () => {
    const editor = createEditor()
    const moving = editor.createShape("RECTANGLE", 0, 0, 40, 40)
    const key = editor.createShape("RECTANGLE", 100, 80, 40, 40)
    editor.updateNode(key, { locked: true })

    const capability = getAlignmentCapability(
      editor,
      [moving, key],
      "key-object"
    )

    expect(capability.enabled).toBe(true)
  })

  it("requires three movable layers for distribution", () => {
    const editor = createEditor()
    const first = editor.createShape("RECTANGLE", 0, 0, 40, 40)
    const second = editor.createShape("RECTANGLE", 100, 0, 40, 40)

    expect(distributionCapability(editor, [first, second]).enabled).toBe(false)
  })
})
