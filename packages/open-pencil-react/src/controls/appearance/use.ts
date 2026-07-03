import type { SceneNode } from "@open-pencil/core/scene-graph"

import { isMixed, useNodeProps, type MixedValue } from "../node-props"
import { supportsCornerRadius } from "./helpers"

type CornerKey =
  | "cornerRadius"
  | "topLeftRadius"
  | "topRightRadius"
  | "bottomRightRadius"
  | "bottomLeftRadius"

type VisibilityState = "hidden" | "mixed" | "visible"

export function useAppearance() {
  const state = useNodeProps()
  const opacity = state.merged("opacity") as MixedValue<number>
  const visible = state.merged("visible") as MixedValue<boolean>
  const cornerRadius = state.merged("cornerRadius") as MixedValue<number>
  const independentCorners = state.merged(
    "independentCorners"
  ) as MixedValue<boolean>
  const canEditCornerRadius = state.nodes.some((node) =>
    supportsCornerRadius(node.type)
  )

  const visibilityState: VisibilityState = isMixed(visible)
    ? "mixed"
    : visible
      ? "visible"
      : "hidden"

  function updateOpacity(percent: number, label = "Update opacity") {
    state.updateAllWithUndo({ opacity: percent / 100 }, label)
  }

  function previewOpacity(percent: number) {
    state.previewAll({ opacity: percent / 100 })
  }

  function commitOpacity(percent: number, label = "Update opacity") {
    const previous = new Map<string, Partial<SceneNode>>()
    for (const node of state.nodes) {
      previous.set(node.id, { opacity: node.opacity })
      state.editor.updateNode(node.id, { opacity: percent / 100 })
    }
    state.commitAll(previous, label)
  }

  function setVisible(nextVisible: boolean) {
    state.updateAllWithUndo(
      { visible: nextVisible },
      nextVisible ? "Show selection" : "Hide selection"
    )
  }

  function toggleVisibility() {
    setVisible(visibilityState !== "hidden" ? false : true)
  }

  function toggleIndependentCorners() {
    const next = isMixed(independentCorners) ? true : !independentCorners
    state.updateAllWithUndo(
      { independentCorners: next },
      "Toggle independent corners"
    )
  }

  function updateCornerProp(key: CornerKey, value: number, label?: string) {
    state.updateAllWithUndo({ [key]: value }, label ?? "Update corner radius")
  }

  function previewCornerProp(key: CornerKey, value: number) {
    state.previewAll({ [key]: value })
  }

  function commitCornerProp(key: CornerKey, value: number, label?: string) {
    const previous = new Map<string, Partial<SceneNode>>()
    for (const node of state.nodes) {
      previous.set(node.id, { [key]: node[key] })
      state.editor.updateNode(node.id, { [key]: value })
    }
    state.commitAll(previous, label ?? "Update corner radius")
  }

  return {
    ...state,
    canEditCornerRadius,
    cornerRadius,
    independentCorners,
    opacity,
    opacityPercent: isMixed(opacity) ? opacity : opacity * 100,
    visibilityState,
    visible,
    bottomLeftRadius: state.merged("bottomLeftRadius") as MixedValue<number>,
    bottomRightRadius: state.merged("bottomRightRadius") as MixedValue<number>,
    topLeftRadius: state.merged("topLeftRadius") as MixedValue<number>,
    topRightRadius: state.merged("topRightRadius") as MixedValue<number>,
    commitCornerProp,
    commitOpacity,
    previewCornerProp,
    previewOpacity,
    setVisible,
    toggleIndependentCorners,
    toggleVisibility,
    updateCornerProp,
    updateOpacity,
  }
}
