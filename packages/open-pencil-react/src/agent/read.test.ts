import { createEditor } from "@open-pencil/core/editor"
import { describe, expect, it } from "vitest"

import {
  describeAgentScene,
  describeAgentSelection,
  getAgentNode,
  handleAgentReadRequest,
  listAgentPages,
} from "./read"

function createFixtureEditor() {
  const editor = createEditor()
  const rectId = editor.createShape("RECTANGLE", 10, 20, 100, 80)
  editor.updateNode(rectId, {
    name: "Card",
    opacity: 0.75,
  })

  const frameId = editor.createShape("FRAME", 200, 120, 240, 180)
  editor.updateNode(frameId, { name: "Panel" })

  const textId = editor.createShape("TEXT", 16, 24, 160, 40, frameId)
  editor.updateNode(textId, {
    fontFamily: "Inter",
    fontSize: 24,
    fontWeight: 700,
    name: "Title",
    text: "Hello",
  })

  return { editor, frameId, rectId, textId }
}

function graphSnapshot(editor: ReturnType<typeof createEditor>) {
  return JSON.stringify(
    [...editor.graph.nodes.entries()].map(([id, node]) => [id, node])
  )
}

describe("agent read handlers", () => {
  it("lists pages with the current page and node counts", () => {
    const { editor } = createFixtureEditor()
    const secondPageId = editor.addPage("Second")

    expect(listAgentPages(editor)).toMatchObject({
      currentPageId: editor.state.currentPageId,
      pages: expect.arrayContaining([
        expect.objectContaining({
          isCurrent: false,
          nodeCount: 3,
          type: "CANVAS",
        }),
        expect.objectContaining({
          id: secondPageId,
          isCurrent: true,
          name: "Second",
          nodeCount: 0,
        }),
      ]),
    })
  })

  it("returns a serialized node with parent and child summaries", () => {
    const { editor, frameId, textId } = createFixtureEditor()
    const result = getAgentNode(editor, frameId)

    expect(result).toMatchObject({
      children: [expect.objectContaining({ id: textId, name: "Title" })],
      node: expect.objectContaining({
        childCount: 1,
        id: frameId,
        name: "Panel",
        type: "FRAME",
      }),
      parent: expect.objectContaining({
        id: editor.state.currentPageId,
        type: "CANVAS",
      }),
    })
  })

  it("returns NODE_NOT_FOUND for a missing node", () => {
    const { editor } = createFixtureEditor()

    expect(getAgentNode(editor, "missing")).toEqual({
      error: {
        code: "NODE_NOT_FOUND",
        message: "Node not found: missing",
      },
      ok: false,
    })
  })

  it("describes the current selection", () => {
    const { editor, rectId, textId } = createFixtureEditor()
    editor.state.selectedIds = new Set([rectId, textId])

    expect(describeAgentSelection(editor)).toMatchObject({
      selectedCount: 2,
      selectedIds: [rectId, textId],
      nodes: [
        expect.objectContaining({ id: rectId, name: "Card" }),
        expect.objectContaining({
          fontFamily: "Inter",
          fontSize: 24,
          fontWeight: 700,
          id: textId,
          text: "Hello",
          type: "TEXT",
        }),
      ],
    })
  })

  it("describes the current scene and respects truncation limits", () => {
    const { editor, rectId } = createFixtureEditor()
    editor.state.selectedIds = new Set([rectId])

    expect(describeAgentScene(editor, { maxNodes: 1 })).toMatchObject({
      nodeCountsByType: {
        FRAME: 1,
        RECTANGLE: 1,
        TEXT: 1,
      },
      selection: {
        selectedCount: 1,
        selectedIds: [rectId],
      },
      totalNodesOnPage: 3,
      truncated: true,
    })
  })

  it("dispatches bridge read requests and rejects unknown methods", () => {
    const { editor } = createFixtureEditor()

    expect(
      handleAgentReadRequest(editor, {
        id: "req_1",
        method: "agent.list_pages",
      })
    ).toMatchObject({
      id: "req_1",
      ok: true,
      result: { currentPageId: editor.state.currentPageId },
    })

    expect(
      handleAgentReadRequest(editor, {
        id: "req_2",
        method: "agent.unknown",
      })
    ).toEqual({
      error: {
        code: "METHOD_NOT_FOUND",
        message: "Unsupported agent bridge method: agent.unknown",
      },
      id: "req_2",
      ok: false,
    })
  })

  it("does not mutate editor state while reading", () => {
    const { editor, rectId } = createFixtureEditor()
    editor.state.selectedIds = new Set([rectId])
    const beforeGraph = graphSnapshot(editor)
    const beforeSelection = [...editor.state.selectedIds]
    const beforePageId = editor.state.currentPageId
    const beforeSceneVersion = editor.state.sceneVersion

    describeAgentScene(editor)
    describeAgentSelection(editor)
    listAgentPages(editor)
    getAgentNode(editor, rectId)

    expect(graphSnapshot(editor)).toBe(beforeGraph)
    expect([...editor.state.selectedIds]).toEqual(beforeSelection)
    expect(editor.state.currentPageId).toBe(beforePageId)
    expect(editor.state.sceneVersion).toBe(beforeSceneVersion)
  })
})
