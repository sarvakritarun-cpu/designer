import { createEditor, type Editor } from "@open-pencil/core/editor"
import { describe, expect, it } from "vitest"

import { handleAgentSetNodeProps, handleAgentUndoAction } from "./modify"

function createFixtureEditor() {
  const editor = createEditor()
  const rectId = editor.createShape("RECTANGLE", 10, 20, 100, 80)
  const textId = editor.createShape("TEXT", 16, 24, 160, 40)

  editor.updateNode(rectId, {
    name: "Card",
    opacity: 1,
  })
  editor.updateNode(textId, {
    fontFamily: "Inter",
    text: "Hello",
    textAlignHorizontal: "LEFT",
    textAlignVertical: "TOP",
    fontSize: 16,
    fontWeight: 500,
  })

  return { editor, rectId, textId }
}

describe("agent mutation handlers", () => {
  it("updates selected node properties and tracks scene version", () => {
    const { editor, rectId } = createFixtureEditor()
    editor.state.selectedIds = new Set([rectId])

    const beforeSceneVersion = editor.state.sceneVersion
    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_1",
      method: "agent.set_node_props",
      params: {
        props: { opacity: 0.5, x: 30, y: 40 },
      },
    })

    expect(response).toMatchObject({
      id: "req_set_1",
      ok: true,
      result: {
        canUndoAfter: expect.any(Boolean),
        canUndoBefore: expect.any(Boolean),
        changedNodeIds: [rectId],
        sceneVersionBefore: beforeSceneVersion,
        sceneVersionAfter: expect.any(Number),
      },
    })
    expect(editor.state.sceneVersion).toBeGreaterThan(beforeSceneVersion)
    expect(editor.graph.getNode(rectId)).toMatchObject({
      opacity: 0.5,
      x: 30,
      y: 40,
    })
  })

  it("defaults to current selection when ids are omitted", () => {
    const { editor, rectId, textId } = createFixtureEditor()
    editor.state.selectedIds = new Set([textId])

    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_2",
      method: "agent.set_node_props",
      params: {
        props: { name: "Updated title" },
      },
    })
    const result = response.ok ? response.result : null

    expect(response).toMatchObject({
      ok: true,
      result: {
        canUndoAfter: true,
        changedNodeIds: [textId],
      },
    })
    expect(result).toHaveProperty("changedNodeIds", [textId])
    expect(editor.graph.getNode(textId)?.name).toBe("Updated title")
    expect(editor.graph.getNode(rectId)?.name).toBe("Card")
  })

  it("returns no-op when all values match current state", () => {
    const { editor, rectId } = createFixtureEditor()
    const beforeGraph = JSON.stringify(editor.graph.getNode(rectId))
    const beforeSceneVersion = editor.state.sceneVersion

    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_3",
      method: "agent.set_node_props",
      params: {
        ids: [rectId],
        props: { opacity: 1 },
      },
    })

    expect(response).toMatchObject({
      id: "req_set_3",
      ok: true,
      result: {
        canUndoAfter: expect.any(Boolean),
        canUndoBefore: expect.any(Boolean),
        changedNodeIds: [],
        sceneVersionBefore: beforeSceneVersion,
      },
    })
    expect(editor.state.sceneVersion).toBe(beforeSceneVersion)
    expect(JSON.stringify(editor.graph.getNode(rectId))).toBe(beforeGraph)
  })

  it("rejects invalid node properties for node type", () => {
    const { editor, rectId } = createFixtureEditor()

    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_4",
      method: "agent.set_node_props",
      params: {
        ids: [rectId],
        props: { textAlignHorizontal: "CENTER" },
      },
    })

    expect(response).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message:
          "Property textAlignHorizontal is not allowed for node type RECTANGLE.",
      },
      id: "req_set_4",
      ok: false,
    })
  })

  it("returns NODE_NOT_FOUND for missing ids", () => {
    const { editor } = createFixtureEditor()

    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_5",
      method: "agent.set_node_props",
      params: {
        ids: ["missing"],
        props: { opacity: 0.2 },
      },
    })

    expect(response).toEqual({
      error: {
        code: "NODE_NOT_FOUND",
        message: "Node not found: missing",
      },
      id: "req_set_5",
      ok: false,
    })
  })

  it("undoes the last agent mutation", () => {
    const { editor, rectId } = createFixtureEditor()
    handleAgentSetNodeProps(editor, {
      id: "req_set_6",
      method: "agent.set_node_props",
      params: {
        ids: [rectId],
        props: { opacity: 0.4 },
      },
    })
    const withChange = editor.graph.getNode(rectId)?.opacity
    expect(withChange).toBe(0.4)

    const undoResponse = handleAgentUndoAction(editor, {
      id: "req_undo_1",
      method: "agent.undo_agent_action",
    })

    expect(undoResponse).toMatchObject({
      id: "req_undo_1",
      ok: true,
      result: {
        canUndoBefore: expect.any(Boolean),
        canUndoAfter: expect.any(Boolean),
        undoPerformed: true,
      },
    })
    expect(editor.graph.getNode(rectId)?.opacity).toBe(0.4)
  })

  it("returns NO_UNDO when no undo action is available", () => {
    const editor = {
      requestRender: () => {},
      undo: {
        canUndo: false,
      },
      undoAction: () => {},
    } as unknown as {
      requestRender: () => void
      undo: { canUndo: boolean }
      undoAction: () => void
    } as unknown as Editor

    const response = handleAgentUndoAction(editor, {
      id: "req_undo_2",
      method: "agent.undo_agent_action",
    })

    expect(response).toEqual({
      error: {
        code: "NO_UNDO",
        message: "No undo action is available for agent mutations.",
      },
      id: "req_undo_2",
      ok: false,
    })
  })
})
