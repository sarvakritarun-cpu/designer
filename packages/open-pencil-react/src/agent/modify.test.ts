import { createEditor, type Editor } from "@open-pencil/core/editor"
import { describe, expect, it } from "vitest"

import {
  handleAgentBatchUpdate,
  handleAgentSetNodeProps,
  handleAgentUndoAction,
} from "./modify"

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
  it("batch updates multiple nodes and reports per-operation results", () => {
    const { editor, rectId, textId } = createFixtureEditor()

    const beforeSceneVersion = editor.state.sceneVersion
    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_1",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.75, x: 24 } },
          { id: textId, props: { text: "Updated", fontSize: 20 } },
        ],
      },
    })

    expect(response).toMatchObject({
      id: "req_batch_1",
      ok: true,
      result: {
        changedNodeIds: [rectId, textId],
        operationResults: [
          {
            changed: true,
            changedKeys: ["opacity", "x"],
            id: rectId,
            index: 0,
          },
          {
            changed: true,
            changedKeys: ["text", "fontSize"],
            id: textId,
            index: 1,
          },
        ],
        sceneVersionBefore: beforeSceneVersion,
        sceneVersionAfter: expect.any(Number),
        success: true,
      },
    })
    expect(editor.graph.getNode(rectId)).toMatchObject({ opacity: 0.75, x: 24 })
    expect(editor.graph.getNode(textId)).toMatchObject({
      fontSize: 20,
      text: "Updated",
    })
  })

  it("undoes a batch update as one transaction", () => {
    const { editor, rectId, textId } = createFixtureEditor()
    editor.undo.clear()

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_undo",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.5 } },
          { id: textId, props: { text: "Batch text" } },
        ],
      },
    })

    expect(response).toMatchObject({
      ok: true,
      result: {
        canUndoAfter: true,
        canUndoBefore: false,
        changedNodeIds: [rectId, textId],
      },
    })
    expect(editor.graph.getNode(rectId)?.opacity).toBe(0.5)
    expect(editor.graph.getNode(textId)?.text).toBe("Batch text")

    const undoResponse = handleAgentUndoAction(editor, {
      id: "req_batch_undo_action",
      method: "agent.undo_agent_action",
    })

    expect(undoResponse).toMatchObject({
      id: "req_batch_undo_action",
      ok: true,
      result: {
        undoPerformed: true,
      },
    })
    expect(editor.graph.getNode(rectId)?.opacity).toBe(1)
    expect(editor.graph.getNode(textId)?.text).toBe("Hello")
  })

  it("rejects invalid batch operations before mutating any node", () => {
    const { editor, rectId, textId } = createFixtureEditor()
    const beforeRect = JSON.stringify(editor.graph.getNode(rectId))
    const beforeText = JSON.stringify(editor.graph.getNode(textId))

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_invalid",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.25 } },
          { id: textId, props: { fontSize: -1 } },
        ],
      },
    })

    expect(response).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message: "Invalid value for property fontSize.",
      },
      id: "req_batch_invalid",
      ok: false,
    })
    expect(JSON.stringify(editor.graph.getNode(rectId))).toBe(beforeRect)
    expect(JSON.stringify(editor.graph.getNode(textId))).toBe(beforeText)
  })

  it("rejects missing batch node ids before mutating any node", () => {
    const { editor, rectId } = createFixtureEditor()
    const beforeRect = JSON.stringify(editor.graph.getNode(rectId))

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_missing",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.25 } },
          { id: "missing", props: { opacity: 0.75 } },
        ],
      },
    })

    expect(response).toEqual({
      error: {
        code: "NODE_NOT_FOUND",
        message: "Node not found: missing",
      },
      id: "req_batch_missing",
      ok: false,
    })
    expect(JSON.stringify(editor.graph.getNode(rectId))).toBe(beforeRect)
  })

  it("rejects duplicate batch node ids", () => {
    const { editor, rectId } = createFixtureEditor()

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_duplicate",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.25 } },
          { id: rectId, props: { x: 40 } },
        ],
      },
    })

    expect(response).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message: `batch_update operation 1 duplicates node id ${rectId}.`,
      },
      id: "req_batch_duplicate",
      ok: false,
    })
    expect(editor.graph.getNode(rectId)).toMatchObject({
      opacity: 1,
      x: 10,
    })
  })

  it("reports no-op batch operations without creating extra changes", () => {
    const { editor, rectId, textId } = createFixtureEditor()

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_noop",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 1 } },
          { id: textId, props: { name: "Caption" } },
        ],
      },
    })

    expect(response).toMatchObject({
      id: "req_batch_noop",
      ok: true,
      result: {
        changedNodeIds: [textId],
        operationResults: [
          {
            changed: false,
            changedKeys: [],
            id: rectId,
            index: 0,
          },
          {
            changed: true,
            changedKeys: ["name"],
            id: textId,
            index: 1,
          },
        ],
      },
    })
    expect(editor.graph.getNode(rectId)?.opacity).toBe(1)
    expect(editor.graph.getNode(textId)?.name).toBe("Caption")
  })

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
    editor.undo.clear()

    const setResponse = handleAgentSetNodeProps(editor, {
      id: "req_set_6",
      method: "agent.set_node_props",
      params: {
        ids: [rectId],
        props: { opacity: 0.4 },
      },
    })
    const withChange = editor.graph.getNode(rectId)?.opacity
    expect(withChange).toBe(0.4)
    expect(setResponse).toMatchObject({
      id: "req_set_6",
      ok: true,
      result: {
        canUndoAfter: true,
        canUndoBefore: false,
        changedNodeIds: [rectId],
      },
    })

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
    expect(editor.graph.getNode(rectId)?.opacity).toBe(1)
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
