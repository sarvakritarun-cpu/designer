import { useCallback, useLayoutEffect, useReducer, useState } from "react"

import {
  useEditor,
  useEditorEvent,
  type SelectionState,
  type Tool,
} from "@workspace/open-pencil-react"
import type { NodeType, SceneNode } from "@open-pencil/core/scene-graph"

import type { InspectorSectionKind } from "./InspectorDisclosure"

const SECTION_ORDER: InspectorSectionKind[] = [
  "transform",
  "alignment",
  "style",
  "typography",
  "fill",
  "stroke",
  "export",
  "variables",
]

const FILL_NODE_TYPES = new Set<NodeType>([
  "BOOLEAN_OPERATION",
  "ELLIPSE",
  "FRAME",
  "POLYGON",
  "RECTANGLE",
  "ROUNDED_RECTANGLE",
  "SECTION",
  "SHAPE_WITH_TEXT",
  "STAR",
])

const STROKE_NODE_TYPES = new Set<NodeType>(["CONNECTOR", "LINE", "VECTOR"])

export type InspectorFocusReason =
  | "editing-text"
  | "fallback"
  | "multi-selection"
  | "structural-node"
  | "text-node"
  | "visual-node"
  | "stroke-node"

export type InspectorFocusContext = {
  activeTool: Tool
  creationInProgress: boolean
  editingTextId: string | null
  selectedCount: number
  selectedIds: readonly string[]
  selectedNodeTypes: readonly NodeType[]
}

export type InspectorFocusRecommendation = {
  reason: InspectorFocusReason
  section: InspectorSectionKind
}

export function recommendInspectorSection(
  context: InspectorFocusContext
): InspectorFocusRecommendation | null {
  if (context.editingTextId) {
    return { reason: "editing-text", section: "typography" }
  }

  if (context.selectedCount === 0 || context.creationInProgress) {
    return null
  }

  if (context.selectedCount >= 2) {
    return { reason: "multi-selection", section: "alignment" }
  }

  const nodeType = context.selectedNodeTypes[0]
  if (nodeType === "TEXT") {
    return { reason: "text-node", section: "typography" }
  }

  if (nodeType && STROKE_NODE_TYPES.has(nodeType)) {
    return { reason: "stroke-node", section: "stroke" }
  }

  if (nodeType && FILL_NODE_TYPES.has(nodeType)) {
    return { reason: "visual-node", section: "fill" }
  }

  if (
    nodeType === "COMPONENT" ||
    nodeType === "COMPONENT_SET" ||
    nodeType === "GROUP" ||
    nodeType === "INSTANCE"
  ) {
    return { reason: "structural-node", section: "transform" }
  }

  return { reason: "fallback", section: "transform" }
}

export type InspectorFocusState = {
  autoSection: InspectorSectionKind | null
  contextKey: string | null
  manualSections: InspectorSectionKind[]
  openSections: InspectorSectionKind[]
  recommendedSection: InspectorSectionKind | null
  suppressedSections: InspectorSectionKind[]
}

export type InspectorFocusAction =
  | {
      type: "context"
      contextKey: string | null
      recommendation: InspectorFocusRecommendation | null
    }
  | {
      type: "user-change"
      openSections: InspectorSectionKind[]
    }

export const initialInspectorFocusState: InspectorFocusState = {
  autoSection: null,
  contextKey: null,
  manualSections: [],
  openSections: [],
  recommendedSection: null,
  suppressedSections: [],
}

function orderedSections(sections: ReadonlySet<InspectorSectionKind>) {
  return SECTION_ORDER.filter((section) => sections.has(section))
}

export function inspectorFocusReducer(
  state: InspectorFocusState,
  action: InspectorFocusAction
): InspectorFocusState {
  if (action.type === "user-change") {
    const previousOpen = new Set(state.openSections)
    const nextOpen = new Set(action.openSections)
    const manualSections = new Set(state.manualSections)
    const suppressedSections = new Set(state.suppressedSections)
    let autoSection = state.autoSection

    for (const section of SECTION_ORDER) {
      if (!previousOpen.has(section) && nextOpen.has(section)) {
        manualSections.add(section)
        suppressedSections.delete(section)
      }

      if (previousOpen.has(section) && !nextOpen.has(section)) {
        manualSections.delete(section)
        if (section === state.recommendedSection) {
          suppressedSections.add(section)
        }
        if (section === autoSection) {
          autoSection = null
        }
      }
    }

    return {
      ...state,
      autoSection,
      manualSections: orderedSections(manualSections),
      openSections: orderedSections(nextOpen),
      suppressedSections: orderedSections(suppressedSections),
    }
  }

  const contextChanged = action.contextKey !== state.contextKey
  const manualSections = new Set(state.manualSections)
  const openSections = new Set(state.openSections)
  const suppressedSections = contextChanged
    ? new Set<InspectorSectionKind>()
    : new Set(state.suppressedSections)
  const recommendedSection = action.recommendation?.section ?? null
  let autoSection = state.autoSection

  if (action.contextKey === null) {
    if (autoSection && !manualSections.has(autoSection)) {
      openSections.delete(autoSection)
    }

    return {
      autoSection: null,
      contextKey: null,
      manualSections: orderedSections(manualSections),
      openSections: orderedSections(openSections),
      recommendedSection: null,
      suppressedSections: [],
    }
  }

  if (autoSection !== recommendedSection) {
    if (autoSection && !manualSections.has(autoSection)) {
      openSections.delete(autoSection)
    }
    autoSection = null
  }

  if (recommendedSection && !suppressedSections.has(recommendedSection)) {
    openSections.add(recommendedSection)
    if (!manualSections.has(recommendedSection)) {
      autoSection = recommendedSection
    }
  }

  return {
    autoSection,
    contextKey: action.contextKey,
    manualSections: orderedSections(manualSections),
    openSections: orderedSections(openSections),
    recommendedSection,
    suppressedSections: orderedSections(suppressedSections),
  }
}

function selectionContextKey(
  selectedIds: readonly string[],
  editingTextId: string | null
) {
  if (selectedIds.length === 0) {
    return null
  }

  const selectionKey = [...selectedIds].sort().join(",")
  return editingTextId
    ? `editing:${editingTextId}|selection:${selectionKey}`
    : `selection:${selectionKey}`
}

export function useInspectorFocus(selection: SelectionState) {
  const editor = useEditor()
  const [pendingCreation, setPendingCreation] = useState<Pick<
    SceneNode,
    "id" | "type"
  > | null>(null)
  const [state, dispatch] = useReducer(
    inspectorFocusReducer,
    initialInspectorFocusState
  )

  useEditorEvent("node:created", (node) => {
    if (editor.state.activeTool !== "SELECT" && node.type !== "TEXT") {
      setPendingCreation({ id: node.id, type: node.type })
    }
  })

  useEditorEvent("selection:changed", (selectedIds) => {
    setPendingCreation((current) =>
      current && !selectedIds.includes(current.id) ? null : current
    )
  })

  useEditorEvent("tool:changed", (tool) => {
    if (tool === "SELECT") {
      setPendingCreation(null)
    }
  })

  const activeTool = editor.state.activeTool
  const editingTextId = editor.state.editingTextId
  const selectedNodeTypes = selection.selectedIds.flatMap((id) => {
    const node = editor.graph.getNode(id)
    return node ? [node.type] : []
  })
  const creationInProgress = Boolean(
    pendingCreation &&
    activeTool !== "SELECT" &&
    selection.selectedIds.includes(pendingCreation.id)
  )
  const contextKey = selectionContextKey(selection.selectedIds, editingTextId)
  const recommendation = recommendInspectorSection({
    activeTool,
    creationInProgress,
    editingTextId,
    selectedCount: selection.selectedCount,
    selectedIds: selection.selectedIds,
    selectedNodeTypes,
  })
  const recommendationReason = recommendation?.reason ?? null
  const recommendedSection = recommendation?.section ?? null

  useLayoutEffect(() => {
    if (creationInProgress) {
      return
    }

    dispatch({
      type: "context",
      contextKey,
      recommendation:
        recommendationReason && recommendedSection
          ? { reason: recommendationReason, section: recommendedSection }
          : null,
    })
  }, [contextKey, creationInProgress, recommendationReason, recommendedSection])

  const onOpenSectionsChange = useCallback(
    (openSections: InspectorSectionKind[]) => {
      dispatch({ type: "user-change", openSections })
    },
    []
  )

  return {
    onOpenSectionsChange,
    openSections: state.openSections,
  }
}
