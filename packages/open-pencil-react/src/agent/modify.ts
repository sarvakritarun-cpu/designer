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
  changedKeys: string[]
  id: string
  patch: NodePatch
}

type BatchUpdateOperationInput = {
  id: string
  props: Record<string, unknown>
}

type BatchUpdateOperationResult = {
  changed: boolean
  changedKeys: string[]
  id: string
  index: number
}

type CreateNodeType =
  "FRAME" | "RECTANGLE" | "ELLIPSE" | "LINE" | "POLYGON" | "STAR" | "TEXT"

type CreateNodeParams = {
  height: number
  parentId: string
  props: Record<string, unknown>
  type: CreateNodeType
  width: number
  x: number
  y: number
}

type DeletedNodeEntry = {
  id: string
  parentId: string
  parentIndex: number
  snapshots: Map<string, SceneNode>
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

const CREATE_NODE_TYPES = new Set<CreateNodeType>([
  "FRAME",
  "RECTANGLE",
  "ELLIPSE",
  "LINE",
  "POLYGON",
  "STAR",
  "TEXT",
])

const CREATE_PARENT_TYPES = new Set(["CANVAS", "FRAME", "GROUP", "SECTION"])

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

type ValidateNodePatchResult =
  | {
      ok: true
      operation: MutationOperation
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type ValidatePropsResult =
  | {
      ok: true
      changedKeys: string[]
      patch: NodePatch
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type BatchUpdateParamsResult =
  | {
      ok: true
      operations: BatchUpdateOperationInput[]
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type CreateNodeParamsResult =
  | {
      ok: true
      params: CreateNodeParams
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type DeleteNodeParamsResult =
  | {
      ok: true
      ids: string[]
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

function allowedPropsForNodeType(type: SceneNode["type"]) {
  return type === "TEXT" ? ALLOWED_TEXT_KEYS : ALLOWED_COMMON_KEYS
}

function validateAllowedProps(
  request: AgentBridgeRequest,
  nodeType: SceneNode["type"],
  props: Record<string, unknown>
) {
  const allowed = allowedPropsForNodeType(nodeType)

  for (const [key, value] of Object.entries(props)) {
    if (!allowed.has(key)) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `Property ${key} is not allowed for node type ${nodeType}.`
      )
    }

    const validate = VALIDATORS[key]
    if (!validate?.(value)) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `Invalid value for property ${key}.`
      )
    }
  }

  return null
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

function validatePropsForNodeType(
  request: AgentBridgeRequest,
  node: SceneNode,
  props: Record<string, unknown>
): ValidatePropsResult {
  const allowed = allowedPropsForNodeType(node.type)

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
  const changedKeys: string[] = []
  const current = node as SceneNode & Record<string, unknown>
  for (const [key, value] of Object.entries(props)) {
    if (!isJsonEqual(current[key], value)) {
      patch[key] = value
      changedKeys.push(key)
    }
  }

  return { changedKeys, ok: true, patch }
}

function validateNodePatch(
  editor: Editor,
  request: AgentBridgeRequest,
  nodeId: string,
  props: Record<string, unknown>
): ValidateNodePatchResult {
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

  const propsResult = validatePropsForNodeType(request, node, props)
  if (!propsResult.ok) {
    return propsResult
  }

  return {
    ok: true,
    operation: {
      changedKeys: propsResult.changedKeys,
      id: nodeId,
      patch: propsResult.patch,
    },
  }
}

function finiteNumberOrDefault(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

function positiveNumberOrDefault(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback
}

function ensureCreateNodeParams(
  editor: Editor,
  request: AgentBridgeRequest
): CreateNodeParamsResult {
  if (!isRecord(request.params)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "create_node requires a type."
      ),
    }
  }

  const params = request.params
  if (
    typeof params.type !== "string" ||
    !CREATE_NODE_TYPES.has(params.type as CreateNodeType)
  ) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "create_node type must be one of FRAME, RECTANGLE, ELLIPSE, LINE, POLYGON, STAR, or TEXT."
      ),
    }
  }

  const parentId =
    params.parentId === undefined
      ? editor.state.currentPageId
      : typeof params.parentId === "string" && params.parentId.length > 0
        ? params.parentId
        : null

  if (!parentId) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "create_node parentId must be a non-empty string when provided."
      ),
    }
  }

  const parent = editor.graph.getNode(parentId)
  if (!parent) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "NODE_NOT_FOUND",
        `Parent node not found: ${parentId}`
      ),
    }
  }

  if (!CREATE_PARENT_TYPES.has(parent.type)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `Parent node ${parentId} cannot contain created nodes.`
      ),
    }
  }

  if (parent.locked) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "LOCKED_NODE",
        `Parent node is locked: ${parentId}`
      ),
    }
  }

  for (const [key, value] of [
    ["x", params.x],
    ["y", params.y],
    ["width", params.width],
    ["height", params.height],
  ] as const) {
    if (
      value !== undefined &&
      (typeof value !== "number" || !Number.isFinite(value))
    ) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `create_node ${key} must be a finite number.`
        ),
      }
    }
  }

  for (const [key, value] of [
    ["width", params.width],
    ["height", params.height],
  ] as const) {
    if (value !== undefined && typeof value === "number" && value <= 0) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `create_node ${key} must be greater than 0.`
        ),
      }
    }
  }

  if (params.props !== undefined && !isRecord(params.props)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "create_node props must be an object when provided."
      ),
    }
  }

  const type = params.type as CreateNodeType
  const defaultWidth = type === "TEXT" ? 160 : 100
  const defaultHeight = type === "TEXT" ? 40 : 100

  return {
    ok: true,
    params: {
      height: positiveNumberOrDefault(params.height, defaultHeight),
      parentId,
      props: params.props ? { ...params.props } : {},
      type,
      width: positiveNumberOrDefault(params.width, defaultWidth),
      x: finiteNumberOrDefault(params.x, 0),
      y: finiteNumberOrDefault(params.y, 0),
    },
  }
}

function ensureDeleteNodeParams(
  request: AgentBridgeRequest
): DeleteNodeParamsResult {
  if (!isRecord(request.params) || !Array.isArray(request.params.ids)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "delete_node requires a non-empty ids array."
      ),
    }
  }

  const ids = request.params.ids
  if (
    ids.length === 0 ||
    ids.some((id) => typeof id !== "string" || id.length === 0)
  ) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "delete_node ids must be a non-empty array of non-empty strings."
      ),
    }
  }

  const uniqueIds: string[] = []
  const seenIds = new Set<string>()
  for (const id of ids) {
    if (seenIds.has(id)) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `delete_node ids contains duplicate node id ${id}.`
        ),
      }
    }
    seenIds.add(id)
    uniqueIds.push(id)
  }

  return { ids: uniqueIds, ok: true }
}

function serializeMutationNode(node: SceneNode) {
  return {
    childIds: [...node.childIds],
    height: node.height,
    id: node.id,
    locked: node.locked,
    name: node.name,
    parentId: node.parentId,
    type: node.type,
    visible: node.visible,
    width: node.width,
    x: node.x,
    y: node.y,
  }
}

function snapshotSubtree(editor: Editor, rootId: string) {
  const snapshots = new Map<string, SceneNode>()
  const walk = (id: string) => {
    const node = editor.graph.getNode(id)
    if (!node) {
      return
    }

    snapshots.set(id, structuredClone(node))
    for (const childId of node.childIds) {
      walk(childId)
    }
  }

  walk(rootId)
  return snapshots
}

function restoreSubtree(
  editor: Editor,
  snapshot: SceneNode,
  parentId: string,
  snapshots: Map<string, SceneNode>,
  parentIndex?: number
) {
  const { childIds, ...rest } = snapshot
  editor.graph.createNode(snapshot.type, parentId, {
    ...rest,
    id: snapshot.id,
  })

  if (parentIndex !== undefined) {
    editor.graph.insertChildAt(snapshot.id, parentId, parentIndex)
  }

  for (const childId of childIds) {
    const child = snapshots.get(childId)
    if (child) {
      restoreSubtree(editor, child, snapshot.id, snapshots)
    }
  }
}

function restoreDeletedEntries(
  editor: Editor,
  entries: DeletedNodeEntry[],
  selection: Set<string>
) {
  for (const entry of [...entries].sort(
    (left, right) => left.parentIndex - right.parentIndex
  )) {
    const snapshot = entry.snapshots.get(entry.id)
    if (snapshot && !editor.graph.getNode(entry.id)) {
      restoreSubtree(
        editor,
        snapshot,
        entry.parentId,
        entry.snapshots,
        entry.parentIndex
      )
    }
  }

  editor.select([...selection])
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

    const operationResult = validateNodePatch(editor, request, nodeId, props)
    if (!operationResult.ok) {
      return operationResult
    }

    if (operationResult.operation.changedKeys.length > 0) {
      operations.push(operationResult.operation)
    }
  }

  return { operations, ok: true }
}

function ensureBatchUpdateParams(
  request: AgentBridgeRequest
): BatchUpdateParamsResult {
  if (!isRecord(request.params)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "batch_update requires an operations array."
      ),
    }
  }

  const rawOperations = request.params.operations
  if (!Array.isArray(rawOperations) || rawOperations.length === 0) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "batch_update requires a non-empty operations array."
      ),
    }
  }

  const operations: BatchUpdateOperationInput[] = []
  const seenIds = new Set<string>()

  for (const [index, rawOperation] of rawOperations.entries()) {
    if (!isRecord(rawOperation)) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `batch_update operation ${index} must be an object.`
        ),
      }
    }

    const { id, props } = rawOperation
    if (typeof id !== "string" || id.length === 0) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `batch_update operation ${index} requires a non-empty string id.`
        ),
      }
    }

    if (seenIds.has(id)) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `batch_update operation ${index} duplicates node id ${id}.`
        ),
      }
    }
    seenIds.add(id)

    if (!isRecord(props) || Object.keys(props).length === 0) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `batch_update operation ${index} requires a non-empty props object.`
        ),
      }
    }

    operations.push({ id, props })
  }

  return { ok: true, operations }
}

export function handleAgentCreateNode(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const paramsResult = ensureCreateNodeParams(editor, request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const params = paramsResult.params
  const propsError = validateAllowedProps(
    request,
    params.type as SceneNode["type"],
    params.props
  )
  if (propsError) {
    return propsError
  }

  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion
  const beforeSelection = new Set(editor.state.selectedIds)
  let createdNodeId = ""

  editor.undo.runBatch("Agent create_node", () => {
    createdNodeId = editor.createShape(
      params.type,
      params.x,
      params.y,
      params.width,
      params.height,
      params.parentId
    )

    const node = editor.graph.getNode(createdNodeId)
    if (node && Object.keys(params.props).length > 0) {
      const propsResult = validatePropsForNodeType(request, node, params.props)
      if (!propsResult.ok) {
        throw new Error(
          propsResult.error.ok
            ? "Invalid create_node props."
            : propsResult.error.error.message
        )
      }

      if (propsResult.changedKeys.length > 0) {
        editor.updateNodeWithUndo(
          createdNodeId,
          propsResult.patch as Partial<SceneNode>,
          "Agent create_node"
        )
      }
    }

    editor.pushUndoEntry({
      label: "Agent create_node selection",
      forward: () => {
        editor.select([createdNodeId])
      },
      inverse: () => {
        editor.select([...beforeSelection])
      },
    })
  })

  editor.select([createdNodeId])
  editor.requestRender()

  const node = editor.graph.getNode(createdNodeId)
  return createAgentBridgeSuccessResponse(request.id, {
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
    createdNodeId,
    node: node ? serializeMutationNode(node) : null,
    parentId: params.parentId,
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    selectedIds: [...editor.state.selectedIds],
    success: true,
  })
}

export function handleAgentDeleteNode(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const paramsResult = ensureDeleteNodeParams(request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const skippedLockedNodeIds: string[] = []
  const deleteIds: string[] = []

  for (const id of paramsResult.ids) {
    const node = editor.graph.getNode(id)
    if (!node) {
      return createAgentBridgeErrorResponse(
        request.id,
        "NODE_NOT_FOUND",
        `Node not found: ${id}`
      )
    }

    if (id === editor.graph.rootId || node.type === "CANVAS") {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `delete_node cannot delete root or page node: ${id}`
      )
    }

    if (node.locked) {
      skippedLockedNodeIds.push(id)
      continue
    }

    deleteIds.push(id)
  }

  for (const id of deleteIds) {
    for (const otherId of deleteIds) {
      if (id !== otherId && editor.graph.isDescendant(otherId, id)) {
        return createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `delete_node cannot target both ancestor ${id} and descendant ${otherId}.`
        )
      }
    }
  }

  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion
  const beforeSelection = new Set(editor.state.selectedIds)

  if (deleteIds.length === 0) {
    return createAgentBridgeSuccessResponse(request.id, {
      canUndoAfter: editor.undo.canUndo,
      canUndoBefore: beforeCanUndo,
      deletedNodeIds: [],
      sceneVersionAfter: editor.state.sceneVersion,
      sceneVersionBefore: beforeSceneVersion,
      skippedLockedNodeIds,
      success: true,
    })
  }

  const entries: DeletedNodeEntry[] = []
  const deletedSubtreeIds = new Set<string>()

  for (const id of deleteIds) {
    const node = editor.graph.getNode(id)
    const parentId = node?.parentId
    const parent = parentId ? editor.graph.getNode(parentId) : null
    if (!node || !parentId || !parent) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `delete_node cannot delete node without a valid parent: ${id}`
      )
    }

    const snapshots = snapshotSubtree(editor, id)
    for (const snapshotId of snapshots.keys()) {
      deletedSubtreeIds.add(snapshotId)
    }

    entries.push({
      id,
      parentId,
      parentIndex: parent.childIds.indexOf(id),
      snapshots,
    })
  }

  const afterSelection = new Set(
    [...beforeSelection].filter((id) => !deletedSubtreeIds.has(id))
  )

  for (const id of [...deleteIds].reverse()) {
    editor.graph.deleteNode(id)
  }
  editor.select([...afterSelection])

  editor.pushUndoEntry({
    label: "Agent delete_node",
    forward: () => {
      for (const id of [...deleteIds].reverse()) {
        editor.graph.deleteNode(id)
      }
      editor.select([...afterSelection])
    },
    inverse: () => {
      restoreDeletedEntries(editor, entries, beforeSelection)
    },
  })
  editor.requestRender()

  return createAgentBridgeSuccessResponse(request.id, {
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
    deletedNodeIds: deleteIds,
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    skippedLockedNodeIds,
    success: true,
  })
}

export function handleAgentBatchUpdate(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const paramsResult = ensureBatchUpdateParams(request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const operationResults: BatchUpdateOperationResult[] = []
  const operationsToApply: MutationOperation[] = []

  for (const [index, input] of paramsResult.operations.entries()) {
    const operationResult = validateNodePatch(
      editor,
      request,
      input.id,
      input.props
    )
    if (!operationResult.ok) {
      return operationResult.error
    }

    const { operation } = operationResult
    operationResults.push({
      changed: operation.changedKeys.length > 0,
      changedKeys: operation.changedKeys,
      id: operation.id,
      index,
    })

    if (operation.changedKeys.length > 0) {
      operationsToApply.push(operation)
    }
  }

  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion

  if (operationsToApply.length > 0) {
    editor.undo.runBatch("Agent batch_update", () => {
      for (const op of operationsToApply) {
        editor.updateNodeWithUndo(
          op.id,
          op.patch as Partial<SceneNode>,
          "Agent batch_update"
        )
      }
    })
  }

  return createAgentBridgeSuccessResponse(request.id, {
    changedNodeIds: operationsToApply.map((op) => op.id),
    operationResults,
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    success: true,
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
  })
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
        editor.updateNodeWithUndo(
          op.id,
          op.patch as Partial<SceneNode>,
          "Agent set_node_props"
        )
      }
    })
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
  if (request.method === "agent.create_node") {
    return handleAgentCreateNode(editor, request)
  }

  if (request.method === "agent.delete_node") {
    return handleAgentDeleteNode(editor, request)
  }

  if (request.method === "agent.batch_update") {
    return handleAgentBatchUpdate(editor, request)
  }

  if (request.method === "agent.set_node_props") {
    return handleAgentSetNodeProps(editor, request)
  }

  if (request.method === "agent.undo_agent_action") {
    return handleAgentUndoAction(editor, request)
  }

  return null
}
