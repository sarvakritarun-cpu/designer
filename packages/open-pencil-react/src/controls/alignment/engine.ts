import {
  TransformMatrix,
  getWorldMatrix,
  type Editor,
  type SceneNode,
} from "@open-pencil/core"

export type AlignmentReference = "auto" | "key-object" | "parent" | "selection"

export type AlignmentOperation =
  "bottom" | "horizontal-center" | "left" | "right" | "top" | "vertical-center"

export type DistributionAxis = "horizontal" | "vertical"

export type AlignmentCapability = {
  enabled: boolean
  keyObjectId: string | null
  reason: string | null
  resolvedReference: Exclude<AlignmentReference, "auto"> | null
}

export type AlignmentResult = AlignmentCapability & {
  changedIds: string[]
}

type Bounds = {
  bottom: number
  centerX: number
  centerY: number
  height: number
  left: number
  right: number
  top: number
  width: number
}

type NodeUpdate = {
  id: string
  x: number
  y: number
}

const EPSILON = 1e-6

function boundsFromPoints(points: number[]): Bounds {
  const xs: number[] = []
  const ys: number[] = []
  for (let index = 0; index < points.length; index += 2) {
    xs.push(points[index])
    ys.push(points[index + 1])
  }
  const left = Math.min(...xs)
  const right = Math.max(...xs)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)
  return {
    bottom,
    centerX: (left + right) / 2,
    centerY: (top + bottom) / 2,
    height: bottom - top,
    left,
    right,
    top,
    width: right - left,
  }
}

function unionBounds(bounds: Bounds[]): Bounds {
  const left = Math.min(...bounds.map((value) => value.left))
  const right = Math.max(...bounds.map((value) => value.right))
  const top = Math.min(...bounds.map((value) => value.top))
  const bottom = Math.max(...bounds.map((value) => value.bottom))
  return {
    bottom,
    centerX: (left + right) / 2,
    centerY: (top + bottom) / 2,
    height: bottom - top,
    left,
    right,
    top,
    width: right - left,
  }
}

function nodeBounds(
  editor: Editor,
  node: SceneNode,
  worldToSpace?: number[] | null
): Bounds {
  const world = getWorldMatrix(node, editor.graph)
  const matrix = worldToSpace
    ? TransformMatrix.multiply(worldToSpace, world)
    : world
  return boundsFromPoints(
    TransformMatrix.mapPoints(matrix, [
      0,
      0,
      node.width,
      0,
      node.width,
      node.height,
      0,
      node.height,
    ])
  )
}

function selectedNodes(editor: Editor, ids: readonly string[]) {
  const seen = new Set<string>()
  return ids.flatMap((id) => {
    if (seen.has(id)) return []
    seen.add(id)
    const node = editor.graph.getNode(id)
    return node ? [node] : []
  })
}

function containsNestedSelection(editor: Editor, ids: readonly string[]) {
  const selected = new Set(ids)
  for (const id of ids) {
    let parentId = editor.graph.getNode(id)?.parentId ?? null
    while (parentId) {
      if (selected.has(parentId)) {
        return true
      }
      parentId = editor.graph.getNode(parentId)?.parentId ?? null
    }
  }
  return false
}

function isAutoLayoutControlled(editor: Editor, node: SceneNode) {
  const parent = node.parentId ? editor.graph.getNode(node.parentId) : null
  return (
    parent?.layoutMode !== undefined &&
    parent.layoutMode !== "NONE" &&
    node.layoutPositioning === "AUTO"
  )
}

function isEffectivelyLocked(editor: Editor, node: SceneNode) {
  let current: SceneNode | null = node
  while (current) {
    if (current.locked) return true
    current = current.parentId
      ? (editor.graph.getNode(current.parentId) ?? null)
      : null
  }
  return false
}

function resolveReference(
  reference: AlignmentReference,
  count: number
): Exclude<AlignmentReference, "auto"> {
  if (reference !== "auto") {
    return reference
  }
  return count === 1 ? "parent" : "selection"
}

function alignmentCapability(
  editor: Editor,
  ids: readonly string[],
  reference: AlignmentReference,
  requestedKeyObjectId?: string | null
): AlignmentCapability {
  const nodes = selectedNodes(editor, ids)
  const resolvedReference = resolveReference(reference, nodes.length)
  const keyObjectId =
    resolvedReference === "key-object"
      ? (nodes.find((node) => node.id === requestedKeyObjectId)?.id ??
        nodes.at(-1)?.id ??
        null)
      : null
  const movingNodes = nodes.filter((node) => node.id !== keyObjectId)

  if (nodes.length === 0) {
    return {
      enabled: false,
      keyObjectId,
      reason: "Select at least one layer",
      resolvedReference,
    }
  }
  if (
    (resolvedReference === "selection" || resolvedReference === "key-object") &&
    nodes.length < 2
  ) {
    return {
      enabled: false,
      keyObjectId,
      reason: "Select at least two layers",
      resolvedReference,
    }
  }
  if (containsNestedSelection(editor, ids)) {
    return {
      enabled: false,
      keyObjectId,
      reason: "A parent and its descendant cannot be aligned together",
      resolvedReference,
    }
  }
  if (movingNodes.some((node) => isEffectivelyLocked(editor, node))) {
    return {
      enabled: false,
      keyObjectId,
      reason: "Unlock the layers that need to move",
      resolvedReference,
    }
  }
  if (movingNodes.some((node) => isAutoLayoutControlled(editor, node))) {
    return {
      enabled: false,
      keyObjectId,
      reason: "Auto-layout children must use absolute positioning to align",
      resolvedReference,
    }
  }
  if (
    movingNodes.some((node) => {
      const parent = node.parentId ? editor.graph.getNode(node.parentId) : null
      return (
        parent != null &&
        TransformMatrix.invert(getWorldMatrix(parent, editor.graph)) == null
      )
    })
  ) {
    return {
      enabled: false,
      keyObjectId,
      reason: "A parent transform cannot be resolved",
      resolvedReference,
    }
  }
  if (resolvedReference === "parent") {
    const parentIds = new Set(nodes.map((node) => node.parentId))
    if (parentIds.size !== 1 || nodes[0]?.parentId == null) {
      return {
        enabled: false,
        keyObjectId,
        reason: "Parent alignment requires layers with one common parent",
        resolvedReference,
      }
    }
    const parent = editor.graph.getNode(nodes[0].parentId)
    if (
      !parent ||
      TransformMatrix.invert(getWorldMatrix(parent, editor.graph)) == null
    ) {
      return {
        enabled: false,
        keyObjectId,
        reason: "The parent transform cannot be resolved",
        resolvedReference,
      }
    }
  }

  return {
    enabled: true,
    keyObjectId,
    reason: null,
    resolvedReference,
  }
}

function targetDelta(
  source: Bounds,
  target: Bounds,
  operation: AlignmentOperation
) {
  switch (operation) {
    case "left":
      return { x: target.left - source.left, y: 0 }
    case "horizontal-center":
      return { x: target.centerX - source.centerX, y: 0 }
    case "right":
      return { x: target.right - source.right, y: 0 }
    case "top":
      return { x: 0, y: target.top - source.top }
    case "vertical-center":
      return { x: 0, y: target.centerY - source.centerY }
    case "bottom":
      return { x: 0, y: target.bottom - source.bottom }
  }
}

function worldDeltaToParent(
  editor: Editor,
  node: SceneNode,
  x: number,
  y: number
) {
  const parent = node.parentId ? editor.graph.getNode(node.parentId) : null
  if (!parent) {
    return { x, y }
  }
  const inverse = TransformMatrix.invert(getWorldMatrix(parent, editor.graph))
  if (!inverse) {
    return null
  }
  const mapped = TransformMatrix.mapPoints(inverse, [0, 0, x, y])
  return { x: mapped[2] - mapped[0], y: mapped[3] - mapped[1] }
}

function updateForWorldDelta(
  editor: Editor,
  node: SceneNode,
  x: number,
  y: number
): NodeUpdate | null {
  const local = worldDeltaToParent(editor, node, x, y)
  if (!local) {
    return null
  }
  return { id: node.id, x: node.x + local.x, y: node.y + local.y }
}

function changed(update: NodeUpdate, node: SceneNode) {
  return (
    Math.abs(update.x - node.x) > EPSILON ||
    Math.abs(update.y - node.y) > EPSILON
  )
}

function applyUpdates(editor: Editor, updates: NodeUpdate[], label: string) {
  const actual = updates.filter((update) => {
    const node = editor.graph.getNode(update.id)
    return node ? changed(update, node) : false
  })
  if (actual.length === 0) {
    return []
  }

  const previous = new Map(
    actual.map((update) => {
      const node = editor.graph.getNode(update.id)
      return [update.id, { x: node?.x ?? 0, y: node?.y ?? 0 }]
    })
  )
  for (const update of actual) {
    editor.updateNode(update.id, { x: update.x, y: update.y })
  }
  editor.undo.runBatch(label, () => {
    for (const update of actual) {
      editor.commitNodeUpdate(update.id, previous.get(update.id) ?? {}, label)
    }
  })
  editor.requestRender()
  return actual.map((update) => update.id)
}

function operationLabel(operation: AlignmentOperation) {
  return `Align ${operation.replace("-", " ")}`
}

export function alignSelection(
  editor: Editor,
  ids: readonly string[],
  reference: AlignmentReference,
  operation: AlignmentOperation,
  keyObjectId?: string | null
): AlignmentResult {
  const capability = alignmentCapability(editor, ids, reference, keyObjectId)
  if (!capability.enabled || !capability.resolvedReference) {
    return { ...capability, changedIds: [] }
  }

  const nodes = selectedNodes(editor, ids)
  let updates: NodeUpdate[]

  if (capability.resolvedReference === "parent") {
    const parent = editor.graph.getNode(nodes[0].parentId!)
    if (!parent) {
      return { ...capability, enabled: false, changedIds: [] }
    }
    const inverse = TransformMatrix.invert(getWorldMatrix(parent, editor.graph))
    if (!inverse) {
      return {
        ...capability,
        enabled: false,
        reason: "The parent transform cannot be resolved",
        changedIds: [],
      }
    }
    const selectionBounds = unionBounds(
      nodes.map((node) => nodeBounds(editor, node, inverse))
    )
    const parentBounds = boundsFromPoints([
      0,
      0,
      parent.width,
      0,
      parent.width,
      parent.height,
      0,
      parent.height,
    ])
    const delta = targetDelta(selectionBounds, parentBounds, operation)
    updates = nodes.map((node) => ({
      id: node.id,
      x: node.x + delta.x,
      y: node.y + delta.y,
    }))
  } else {
    const worldBounds = new Map(
      nodes.map((node) => [node.id, nodeBounds(editor, node)])
    )
    const target =
      capability.resolvedReference === "key-object"
        ? worldBounds.get(capability.keyObjectId ?? "")
        : unionBounds([...worldBounds.values()])
    if (!target) {
      return { ...capability, enabled: false, changedIds: [] }
    }
    updates = nodes.flatMap((node) => {
      if (node.id === capability.keyObjectId) {
        return []
      }
      const source = worldBounds.get(node.id)
      if (!source) {
        return []
      }
      const delta = targetDelta(source, target, operation)
      const update = updateForWorldDelta(editor, node, delta.x, delta.y)
      return update ? [update] : []
    })
  }

  return {
    ...capability,
    changedIds: applyUpdates(editor, updates, operationLabel(operation)),
  }
}

export function distributionCapability(
  editor: Editor,
  ids: readonly string[]
): AlignmentCapability {
  const nodes = selectedNodes(editor, ids)
  if (nodes.length < 3) {
    return {
      enabled: false,
      keyObjectId: null,
      reason: "Select at least three layers",
      resolvedReference: "selection",
    }
  }
  if (containsNestedSelection(editor, ids)) {
    return {
      enabled: false,
      keyObjectId: null,
      reason: "A parent and its descendant cannot be distributed together",
      resolvedReference: "selection",
    }
  }
  if (nodes.some((node) => isEffectivelyLocked(editor, node))) {
    return {
      enabled: false,
      keyObjectId: null,
      reason: "Unlock the selected layers",
      resolvedReference: "selection",
    }
  }
  if (nodes.some((node) => isAutoLayoutControlled(editor, node))) {
    return {
      enabled: false,
      keyObjectId: null,
      reason:
        "Auto-layout children must use absolute positioning to distribute",
      resolvedReference: "selection",
    }
  }
  if (
    nodes.some((node) => {
      const parent = node.parentId ? editor.graph.getNode(node.parentId) : null
      return (
        parent != null &&
        TransformMatrix.invert(getWorldMatrix(parent, editor.graph)) == null
      )
    })
  ) {
    return {
      enabled: false,
      keyObjectId: null,
      reason: "A parent transform cannot be resolved",
      resolvedReference: "selection",
    }
  }
  return {
    enabled: true,
    keyObjectId: null,
    reason: null,
    resolvedReference: "selection",
  }
}

export function distributeSelection(
  editor: Editor,
  ids: readonly string[],
  axis: DistributionAxis
): AlignmentResult {
  const capability = distributionCapability(editor, ids)
  if (!capability.enabled) {
    return { ...capability, changedIds: [] }
  }
  const nodes = selectedNodes(editor, ids)
  const entries = nodes
    .map((node) => ({ node, bounds: nodeBounds(editor, node) }))
    .sort((a, b) => {
      const difference =
        axis === "horizontal"
          ? a.bounds.left - b.bounds.left
          : a.bounds.top - b.bounds.top
      return difference || a.node.id.localeCompare(b.node.id)
    })
  const start =
    axis === "horizontal" ? entries[0].bounds.left : entries[0].bounds.top
  const end =
    axis === "horizontal"
      ? entries.at(-1)!.bounds.right
      : entries.at(-1)!.bounds.bottom
  const totalSize = entries.reduce(
    (sum, entry) =>
      sum + (axis === "horizontal" ? entry.bounds.width : entry.bounds.height),
    0
  )
  const gap = (end - start - totalSize) / (entries.length - 1)
  let cursor = start
  const updates = entries.flatMap((entry, index) => {
    const current = axis === "horizontal" ? entry.bounds.left : entry.bounds.top
    const delta = cursor - current
    cursor +=
      (axis === "horizontal" ? entry.bounds.width : entry.bounds.height) + gap
    if (index === 0 || index === entries.length - 1) {
      return []
    }
    const update = updateForWorldDelta(
      editor,
      entry.node,
      axis === "horizontal" ? delta : 0,
      axis === "vertical" ? delta : 0
    )
    return update ? [update] : []
  })
  return {
    ...capability,
    changedIds: applyUpdates(editor, updates, `Distribute ${axis}`),
  }
}

export function getAlignmentCapability(
  editor: Editor,
  ids: readonly string[],
  reference: AlignmentReference,
  keyObjectId?: string | null
) {
  return alignmentCapability(editor, ids, reference, keyObjectId)
}
