import { describe, expect, it } from "vitest"

import { createEditor } from "@open-pencil/core/editor"

import { applyLayerDrop, isInvalidLayerDrop } from "./drag"
import {
  buildLayerTree,
  collectLayerAncestors,
  flattenLayerTree,
} from "./model"

describe("layer tree model", () => {
  it("builds and flattens nested layer trees", () => {
    const editor = createEditor()
    const frameId = editor.createShape("FRAME", 0, 0, 200, 200)
    const childId = editor.createShape("RECTANGLE", 10, 10, 50, 50, frameId)
    editor.renameNode(frameId, "Frame")
    editor.renameNode(childId, "Child")

    const tree = buildLayerTree(editor)

    expect(tree[0].name).toBe("Frame")
    expect(tree[0].children?.[0].name).toBe("Child")
    expect(
      flattenLayerTree(tree, new Set([frameId])).map((node) => node.id)
    ).toEqual([frameId, childId])
    expect(collectLayerAncestors(editor, childId)).toEqual([frameId])
  })
})

describe("layer drag operations", () => {
  it("blocks descendant drops and applies make-child drops", () => {
    const editor = createEditor()
    const frameId = editor.createShape("FRAME", 0, 0, 200, 200)
    const childId = editor.createShape("RECTANGLE", 10, 10, 50, 50, frameId)
    const siblingId = editor.createShape("RECTANGLE", 220, 0, 50, 50)

    expect(isInvalidLayerDrop(editor, frameId, childId)).toBe(true)
    expect(
      applyLayerDrop(editor, {
        instruction: "make-child",
        sourceId: siblingId,
        targetId: frameId,
      })
    ).toBe(true)
    expect(editor.graph.getNode(siblingId)?.parentId).toBe(frameId)
  })
})
