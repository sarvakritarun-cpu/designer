import { describe, expect, it } from "vitest"

import type { NodeType } from "@open-pencil/core/scene-graph"

import {
  initialInspectorFocusState,
  inspectorFocusReducer,
  recommendInspectorSection,
  type InspectorFocusContext,
  type InspectorFocusRecommendation,
  type InspectorFocusState,
} from "./useInspectorFocus"

function focusContext(
  overrides: Partial<InspectorFocusContext> = {}
): InspectorFocusContext {
  return {
    activeTool: "SELECT",
    creationInProgress: false,
    editingTextId: null,
    selectedCount: 1,
    selectedIds: ["node-1"],
    selectedNodeTypes: ["RECTANGLE"],
    ...overrides,
  }
}

function applyContext(
  state: InspectorFocusState,
  contextKey: string | null,
  recommendation: InspectorFocusRecommendation | null
) {
  return inspectorFocusReducer(state, {
    type: "context",
    contextKey,
    recommendation,
  })
}

describe("recommendInspectorSection", () => {
  it("gives active text editing highest priority", () => {
    expect(
      recommendInspectorSection(
        focusContext({
          creationInProgress: true,
          editingTextId: "text-1",
          selectedCount: 2,
          selectedIds: ["text-1", "text-2"],
          selectedNodeTypes: ["TEXT", "TEXT"],
        })
      )
    ).toEqual({ reason: "editing-text", section: "typography" })
  })

  it("does not recommend a panel without selection or during creation", () => {
    expect(
      recommendInspectorSection(
        focusContext({
          selectedCount: 0,
          selectedIds: [],
          selectedNodeTypes: [],
        })
      )
    ).toBeNull()
    expect(
      recommendInspectorSection(focusContext({ creationInProgress: true }))
    ).toBeNull()
  })

  it("prioritizes alignment for multi-selection", () => {
    expect(
      recommendInspectorSection(
        focusContext({
          selectedCount: 2,
          selectedIds: ["node-1", "node-2"],
          selectedNodeTypes: ["TEXT", "RECTANGLE"],
        })
      )
    ).toEqual({ reason: "multi-selection", section: "alignment" })
  })

  it.each<{
    nodeType: NodeType
    reason: InspectorFocusRecommendation["reason"]
    section: InspectorFocusRecommendation["section"]
  }>([
    { nodeType: "TEXT", reason: "text-node", section: "typography" },
    { nodeType: "LINE", reason: "stroke-node", section: "stroke" },
    { nodeType: "VECTOR", reason: "stroke-node", section: "stroke" },
    { nodeType: "CONNECTOR", reason: "stroke-node", section: "stroke" },
    { nodeType: "RECTANGLE", reason: "visual-node", section: "fill" },
    { nodeType: "FRAME", reason: "visual-node", section: "fill" },
    { nodeType: "SECTION", reason: "visual-node", section: "fill" },
    { nodeType: "GROUP", reason: "structural-node", section: "transform" },
    {
      nodeType: "COMPONENT",
      reason: "structural-node",
      section: "transform",
    },
    {
      nodeType: "INSTANCE",
      reason: "structural-node",
      section: "transform",
    },
    { nodeType: "CANVAS", reason: "fallback", section: "transform" },
  ])("maps $nodeType to $section", ({ nodeType, reason, section }) => {
    expect(
      recommendInspectorSection(focusContext({ selectedNodeTypes: [nodeType] }))
    ).toEqual({ reason, section })
  })
})

describe("inspectorFocusReducer", () => {
  const fillRecommendation: InspectorFocusRecommendation = {
    reason: "visual-node",
    section: "fill",
  }
  const typographyRecommendation: InspectorFocusRecommendation = {
    reason: "text-node",
    section: "typography",
  }

  it("keeps a manually closed recommendation suppressed in one context", () => {
    let state = applyContext(
      initialInspectorFocusState,
      "selection:shape-1",
      fillRecommendation
    )
    expect(state.openSections).toEqual(["fill"])

    state = inspectorFocusReducer(state, {
      type: "user-change",
      openSections: [],
    })
    expect(state.suppressedSections).toEqual(["fill"])

    state = applyContext(state, "selection:shape-1", fillRecommendation)
    expect(state.openSections).toEqual([])
  })

  it("clears suppression when the interaction context changes", () => {
    let state = applyContext(
      initialInspectorFocusState,
      "selection:text-1",
      typographyRecommendation
    )
    state = inspectorFocusReducer(state, {
      type: "user-change",
      openSections: [],
    })

    state = applyContext(state, "editing:text-1|selection:text-1", {
      reason: "editing-text",
      section: "typography",
    })

    expect(state.openSections).toEqual(["typography"])
    expect(state.suppressedSections).toEqual([])
  })

  it("preserves manual panels while replacing the previous auto panel", () => {
    let state = applyContext(
      initialInspectorFocusState,
      "selection:shape-1",
      fillRecommendation
    )
    state = inspectorFocusReducer(state, {
      type: "user-change",
      openSections: ["transform", "fill"],
    })

    state = applyContext(state, "selection:text-1", typographyRecommendation)

    expect(state.openSections).toEqual(["transform", "typography"])
    expect(state.manualSections).toEqual(["transform"])
    expect(state.autoSection).toBe("typography")
  })

  it("removes auto-only state on empty selection but keeps manual panels", () => {
    let state = applyContext(
      initialInspectorFocusState,
      "selection:shape-1",
      fillRecommendation
    )
    state = inspectorFocusReducer(state, {
      type: "user-change",
      openSections: ["transform", "fill"],
    })

    state = applyContext(state, null, null)

    expect(state.openSections).toEqual(["transform"])
    expect(state.manualSections).toEqual(["transform"])
    expect(state.suppressedSections).toEqual([])
  })
})
