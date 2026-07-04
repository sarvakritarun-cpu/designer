import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import {
  createAgentBridgeErrorResponse,
  createAgentBridgeSuccessResponse,
  type AgentBridgeRequest,
  type AgentBridgeResponse,
} from "./protocol"
import { handleAgentMutationRequest } from "./modify"

const DEFAULT_MAX_DEPTH = 3
const DEFAULT_MAX_NODES = 200

type NodeSummary = {
  bounds: {
    height: number
    rotation: number
    width: number
    x: number
    y: number
  }
  childCount: number
  childIds: string[]
  id: string
  layoutDirection: SceneNode["layoutDirection"]
  layoutMode: SceneNode["layoutMode"]
  locked: boolean
  name: string
  opacity: number
  parentId: string | null
  type: SceneNode["type"]
  visible: boolean
}

type SerializedNode = NodeSummary & {
  boundVariables: Record<string, string>
  effects: unknown[]
  fills: unknown[]
  strokes: unknown[]
  text?: string
  fontFamily?: string
  fontSize?: number
  fontWeight?: number
  textAlignHorizontal?: SceneNode["textAlignHorizontal"]
  textAlignVertical?: SceneNode["textAlignVertical"]
}

type TreeNode = NodeSummary & {
  children?: TreeNode[]
}

function toJsonSafeArray(value: unknown[]) {
  return JSON.parse(JSON.stringify(value)) as unknown[]
}

function serializeNodeSummary(node: SceneNode): NodeSummary {
  return {
    bounds: {
      height: node.height,
      rotation: node.rotation,
      width: node.width,
      x: node.x,
      y: node.y,
    },
    childCount: node.childIds.length,
    childIds: [...node.childIds],
    id: node.id,
    layoutDirection: node.layoutDirection,
    layoutMode: node.layoutMode,
    locked: node.locked,
    name: node.name,
    opacity: node.opacity,
    parentId: node.parentId,
    type: node.type,
    visible: node.visible,
  }
}

export function serializeAgentNode(node: SceneNode): SerializedNode {
  const serialized: SerializedNode = {
    ...serializeNodeSummary(node),
    boundVariables: { ...node.boundVariables },
    effects: toJsonSafeArray(node.effects),
    fills: toJsonSafeArray(node.fills),
    strokes: toJsonSafeArray(node.strokes),
  }

  if (node.type === "TEXT") {
    serialized.text = node.text
    serialized.fontFamily = node.fontFamily
    serialized.fontSize = node.fontSize
    serialized.fontWeight = node.fontWeight
    serialized.textAlignHorizontal = node.textAlignHorizontal
    serialized.textAlignVertical = node.textAlignVertical
  }

  return serialized
}

function countNodeTypes(editor: Editor, rootId: string) {
  const counts: Record<string, number> = {}
  const visit = (id: string) => {
    const node = editor.graph.getNode(id)
    if (!node) {
      return
    }
    counts[node.type] = (counts[node.type] ?? 0) + 1
    for (const childId of node.childIds) {
      visit(childId)
    }
  }

  const root = editor.graph.getNode(rootId)
  for (const childId of root?.childIds ?? []) {
    visit(childId)
  }
  return counts
}

function parsePositiveInteger(value: unknown, fallback: number, max: number) {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? Math.min(value, max)
    : fallback
}

function serializeTree(
  editor: Editor,
  node: SceneNode,
  depth: number,
  maxDepth: number,
  state: { maxNodes: number; seen: number; truncated: boolean }
): TreeNode | null {
  if (state.seen >= state.maxNodes) {
    state.truncated = true
    return null
  }

  state.seen += 1
  const item: TreeNode = serializeNodeSummary(node)
  if (depth >= maxDepth || node.childIds.length === 0) {
    if (depth >= maxDepth && node.childIds.length > 0) {
      state.truncated = true
    }
    return item
  }

  const children = node.childIds
    .map((childId) => editor.graph.getNode(childId))
    .filter((child): child is SceneNode => Boolean(child))
    .map((child) => serializeTree(editor, child, depth + 1, maxDepth, state))
    .filter((child): child is TreeNode => Boolean(child))

  if (children.length > 0) {
    item.children = children
  }
  return item
}

export function listAgentPages(editor: Editor) {
  const pages = editor.graph.getPages(false)
  return {
    currentPageId: editor.state.currentPageId,
    pages: pages.map((page) => ({
      id: page.id,
      isCurrent: page.id === editor.state.currentPageId,
      name: page.name,
      nodeCount: editor.graph.countDescendants(page.id),
      type: page.type,
    })),
  }
}

export function getAgentNode(editor: Editor, id: string) {
  const node = editor.graph.getNode(id)
  if (!node) {
    return {
      error: {
        code: "NODE_NOT_FOUND",
        message: `Node not found: ${id}`,
      },
      ok: false,
    }
  }

  const parent = node.parentId ? editor.graph.getNode(node.parentId) : null
  return {
    children: node.childIds
      .map((childId) => editor.graph.getNode(childId))
      .filter((child): child is SceneNode => Boolean(child))
      .map(serializeNodeSummary),
    node: serializeAgentNode(node),
    parent: parent ? serializeNodeSummary(parent) : null,
  }
}

export function describeAgentSelection(editor: Editor) {
  const selectedIds = [...editor.state.selectedIds]
  return {
    nodes: editor.getSelectedNodes().map(serializeAgentNode),
    selectedCount: selectedIds.length,
    selectedIds,
  }
}

export function describeAgentScene(
  editor: Editor,
  params: Record<string, unknown> = {}
) {
  const currentPage = editor.graph.getNode(editor.state.currentPageId)
  const maxDepth = parsePositiveInteger(params.maxDepth, DEFAULT_MAX_DEPTH, 20)
  const maxNodes = parsePositiveInteger(
    params.maxNodes,
    DEFAULT_MAX_NODES,
    2000
  )
  const treeState = { maxNodes, seen: 0, truncated: false }

  const tree =
    currentPage?.childIds
      .map((childId) => editor.graph.getNode(childId))
      .filter((child): child is SceneNode => Boolean(child))
      .map((child) => serializeTree(editor, child, 1, maxDepth, treeState))
      .filter((child): child is TreeNode => Boolean(child)) ?? []

  return {
    currentPage: currentPage ? serializeNodeSummary(currentPage) : null,
    documentName: editor.state.documentName,
    nodeCountsByType: currentPage ? countNodeTypes(editor, currentPage.id) : {},
    pageCount: editor.graph.getPages(false).length,
    selection: describeAgentSelection(editor),
    totalNodesOnPage: currentPage
      ? editor.graph.countDescendants(currentPage.id)
      : 0,
    tree,
    truncated: treeState.truncated,
  }
}

function requestParams(request: AgentBridgeRequest) {
  return request.params && typeof request.params === "object"
    ? (request.params as Record<string, unknown>)
    : {}
}

export function handleAgentReadRequest(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const params = requestParams(request)

  if (request.method === "agent.list_pages") {
    return createAgentBridgeSuccessResponse(request.id, listAgentPages(editor))
  }

  if (request.method === "agent.get_node") {
    if (typeof params.id !== "string" || !params.id) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "get_node requires a non-empty string id."
      )
    }

    const result = getAgentNode(editor, params.id)
    if ("ok" in result && result.ok === false) {
      return createAgentBridgeErrorResponse(
        request.id,
        result.error.code,
        result.error.message
      )
    }
    return createAgentBridgeSuccessResponse(request.id, result)
  }

  if (request.method === "agent.describe_selection") {
    return createAgentBridgeSuccessResponse(
      request.id,
      describeAgentSelection(editor)
    )
  }

  if (request.method === "agent.describe_scene") {
    return createAgentBridgeSuccessResponse(
      request.id,
      describeAgentScene(editor, params)
    )
  }

  return createAgentBridgeErrorResponse(
    request.id,
    "METHOD_NOT_FOUND",
    `Unsupported agent bridge method: ${request.method}`
  )
}

export function handleAgentRequest(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse | Promise<AgentBridgeResponse> {
  const mutationResponse = handleAgentMutationRequest(editor, request)
  if (mutationResponse) {
    return mutationResponse
  }

  return handleAgentReadRequest(editor, request)
}

export { handleAgentMutationRequest }
