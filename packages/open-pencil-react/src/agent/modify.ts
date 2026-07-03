import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import {
  createAgentBridgeErrorResponse,
  createAgentBridgeSuccessResponse,
  type AgentBridgeRequest,
  type AgentBridgeResponse,
} from "./protocol"

type AgentBridgeParams = Record<string, unknown>

type NodePatch = Record<string, unknown>

type MutationOperation = {
  id: string
  patch: NodePatch
}

const ALLOWED_TEXT_KEYS = new Set([
  "fills",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "name",
  "opacity",
  "rotation",
  "strokes",
  "text",
  "textAlignHorizontal",
  "textAlignVertical",
  "visible",
  "x",
  "y",
  "width",
  "height",
])

const ALLOWED_COMMON_KEYS = new Set([
  "fills",
  "name",
  "opacity",
  "rotation",
  "strokes",
  "visible",
  "x",
  "y",
  "width",
  "height",
])

const VALIDATORS: Record<string, (value: unknown) => value is unknown> = {
  fills: Array.isArray,
  name: (value): value is string => typeof value === "string",
  opacity: (value): value is number =>
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1,
  rotation: (value): value is number =>
    typeof value === "number" && Number.isFinite(value),
  strokes: Array.isArray,
  text: (value): value is string => typeof value === "string",
  textAlignHorizontal: (value): value is string =>
    typeof value === "string" && value.length > 0,
  textAlignVertical: (value): value is string =>
    typeof value === "string" && value.length > 0,
  visible: (value): value is boolean => typeof value === "boolean",
  x: (value): value is number =>
    typeof value === "number" && Number.isFinite(value),
  y: (value): value is number =>
    typeof value === "number" && Number.isFinite(value),
  width: (value): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0,
  height: (value): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0,
  fontFamily: (value): value is string => typeof value === "string",
  fontSize: (value): value is number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0,
  fontWeight: (value): value is number =>
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 1000,
}

function isRecord(value: unknown): value is AgentBridgeParams {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

type SetNodePropsParamsResult =
  | {
      ok: true
      ids: string[] | undefined
      props: Record<string, unknown>
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type CollectOperationsResult =
  | {
      ok: true
      operations: MutationOperation[]
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

function ensureSetNodePropsParams(
  request: AgentBridgeRequest
): SetNodePropsParamsResult {
  if (!isRecord(request.params)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props requires a props object."
      ),
    }
  }

  const params = request.params as AgentBridgeParams
  const rawIds = params.ids
  const rawProps = params.props

  if (!isRecord(rawProps)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props requires a props object."
      ),
    }
  }

  const props = Object.entries(rawProps)
  if (props.length === 0) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props requires at least one property to update."
      ),
    }
  }

  const ids =
    rawIds === undefined
      ? undefined
      : rawIds === null || !Array.isArray(rawIds)
        ? "__invalid_ids__"
        : rawIds.every(
              (value): value is string =>
                typeof value === "string" && value.length > 0
            )
          ? rawIds
          : "__invalid_ids__"

  if (ids === "__invalid_ids__") {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props ids must be an array of non-empty strings."
      ),
    }
  }

  return {
    ok: true,
    ids,
    props: Object.fromEntries(props),
  }
}

function isJsonEqual(left: unknown, right: unknown) {
  if (Object.is(left, right)) {
    return true
  }

  if (left == null || right == null) {
    return left === right
  }

  if (typeof left !== typeof right) {
    return false
  }

  if (typeof left !== "object") {
    return left === right
  }

  try {
    return JSON.stringify(left) === JSON.stringify(right)
  } catch {
    return false
  }
}

function collectOperations(
  editor: Editor,
  request: AgentBridgeRequest
): CollectOperationsResult {
  const paramsResult = ensureSetNodePropsParams(request)
  if (!paramsResult.ok) {
    return paramsResult
  }

  const { ids, props } = paramsResult
  const effectiveIds = ids ?? [...editor.state.selectedIds]

  if (effectiveIds.length === 0) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props requires a target node id or a non-empty selection."
      ),
    }
  }

  const operations: MutationOperation[] = []
  const seenIds = new Set<string>()

  for (const nodeId of effectiveIds) {
    if (seenIds.has(nodeId)) {
      continue
    }

    seenIds.add(nodeId)

    const node = editor.graph.getNode(nodeId)
    if (!node) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "NODE_NOT_FOUND",
          `Node not found: ${nodeId}`
        ),
      }
    }

    const allowed =
      node.type === "TEXT" ? ALLOWED_TEXT_KEYS : ALLOWED_COMMON_KEYS

    for (const [key, value] of Object.entries(props)) {
      if (!allowed.has(key)) {
        return {
          ok: false,
          error: createAgentBridgeErrorResponse(
            request.id,
            "INVALID_REQUEST",
            `Property ${key} is not allowed for node type ${node.type}.`
          ),
        }
      }

      const validate = VALIDATORS[key]
      if (!validate?.(value)) {
        return {
          ok: false,
          error: createAgentBridgeErrorResponse(
            request.id,
            "INVALID_REQUEST",
            `Invalid value for property ${key}.`
          ),
        }
      }
    }

    const patch: NodePatch = {}
    let hasChange = false
    const current = node as SceneNode & Record<string, unknown>
    for (const [key, value] of Object.entries(props)) {
      if (!isJsonEqual(current[key], value)) {
        hasChange = true
        patch[key] = value
      }
    }

    if (hasChange) {
      operations.push({ id: nodeId, patch })
    }
  }

  return { operations, ok: true }
}

export function handleAgentSetNodeProps(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const paramsResult = collectOperations(editor, request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion
  const beforeChanged = paramsResult.operations.length

  if (beforeChanged > 0) {
    editor.undo.runBatch("Agent set_node_props", () => {
      for (const op of paramsResult.operations) {
        editor.updateNode(op.id, op.patch as Partial<SceneNode>)
      }
    })
    editor.requestRender()
  }

  return createAgentBridgeSuccessResponse(request.id, {
    changedNodeIds: paramsResult.operations.map((op) => op.id),
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    success: true,
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
  })
}

function hasNoArgs(request: AgentBridgeRequest) {
  if (request.params === undefined) {
    return true
  }

  return isRecord(request.params) && Object.keys(request.params).length === 0
}

export function handleAgentUndoAction(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  if (!hasNoArgs(request)) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      "undo_agent_action does not accept parameters."
    )
  }

  if (!editor.undo.canUndo) {
    return createAgentBridgeErrorResponse(
      request.id,
      "NO_UNDO",
      "No undo action is available for agent mutations."
    )
  }

  const beforeCanUndo = editor.undo.canUndo
  editor.undoAction()
  editor.requestRender()

  return createAgentBridgeSuccessResponse(request.id, {
    undoPerformed: true,
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
  })
}

export function handleAgentMutationRequest(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse | null {
  if (request.method === "agent.set_node_props") {
    return handleAgentSetNodeProps(editor, request)
  }

  if (request.method === "agent.undo_agent_action") {
    return handleAgentUndoAction(editor, request)
  }

  return null
}
