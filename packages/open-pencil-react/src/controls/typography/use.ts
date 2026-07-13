import { FONT_WEIGHT_NAMES, weightToStyle } from "@open-pencil/core/text"
import type { SceneNode, TextDecoration } from "@open-pencil/core/scene-graph"

import { isMixed, useNodeProps, type MixedValue } from "../node-props"
import { nextBoldWeight } from "./actions"

type TypographyPropKey = keyof Pick<
  SceneNode,
  | "fontFamily"
  | "fontSize"
  | "fontWeight"
  | "italic"
  | "letterSpacing"
  | "lineHeight"
  | "textAlignHorizontal"
  | "textAlignVertical"
  | "textDecoration"
  | "textDirection"
>

export function useTypography() {
  const state = useNodeProps()
  const textNodes = state.nodes.filter((node) => node.type === "TEXT")
  const active = textNodes.length > 0
  const fontWeight = state.merged("fontWeight") as MixedValue<number>
  const italic = state.merged("italic") as MixedValue<boolean>
  const textDecoration = state.merged(
    "textDecoration"
  ) as MixedValue<TextDecoration>

  function refreshFontAssets(key: TypographyPropKey) {
    if (key !== "fontFamily" && key !== "fontWeight" && key !== "italic") {
      return
    }

    const nodeIds = textNodes.map((node) => node.id)
    void state.editor
      .loadFontsForNodes(nodeIds)
      .then(() => state.editor.requestRender())
      .catch(() => state.editor.requestRender())
  }

  function updateProp<K extends TypographyPropKey>(
    key: K,
    value: SceneNode[K],
    label?: string
  ) {
    if (!active) {
      return
    }
    state.updateAllWithUndo({ [key]: value }, label ?? "Update text")
    refreshFontAssets(key)
  }

  function previewProp<K extends TypographyPropKey>(
    key: K,
    value: SceneNode[K]
  ) {
    if (!active) {
      return
    }
    state.previewAll({ [key]: value })
    refreshFontAssets(key)
  }

  function commitProp<K extends TypographyPropKey>(
    key: K,
    value: SceneNode[K],
    label?: string
  ) {
    if (!active) {
      return
    }
    const previous = new Map<string, Partial<SceneNode>>()
    for (const node of state.nodes) {
      previous.set(node.id, { [key]: node[key] })
      state.editor.updateNode(node.id, { [key]: value })
    }
    state.commitAll(previous, label ?? "Update text")
    refreshFontAssets(key)
  }

  function setFamily(fontFamily: string) {
    updateProp("fontFamily", fontFamily, "Update font family")
  }

  function setWeight(weight: number) {
    updateProp("fontWeight", weight, "Update font weight")
  }

  function setAlign(align: "LEFT" | "CENTER" | "RIGHT" | "JUSTIFIED") {
    updateProp("textAlignHorizontal", align, "Update text align")
  }

  function setDirection(direction: "AUTO" | "LTR" | "RTL") {
    updateProp("textDirection", direction, "Update text direction")
  }

  function toggleBold() {
    setWeight(nextBoldWeight(isMixed(fontWeight) ? 400 : fontWeight))
  }

  function toggleItalic() {
    updateProp("italic", isMixed(italic) ? true : !italic, "Toggle italic")
  }

  function toggleDecoration(decoration: Exclude<TextDecoration, "NONE">) {
    updateProp(
      "textDecoration",
      textDecoration === decoration ? "NONE" : decoration,
      `Toggle ${decoration.toLowerCase()}`
    )
  }

  const weightLabel = isMixed(fontWeight)
    ? "Mixed"
    : (FONT_WEIGHT_NAMES[fontWeight] ?? weightToStyle(fontWeight))

  return {
    ...state,
    active,
    textNodes,
    fontFamily: state.merged("fontFamily") as MixedValue<string>,
    fontSize: state.merged("fontSize") as MixedValue<number>,
    fontWeight,
    italic,
    letterSpacing: state.merged("letterSpacing") as MixedValue<number>,
    lineHeight: state.merged("lineHeight") as MixedValue<number | null>,
    textAlignHorizontal: state.merged("textAlignHorizontal"),
    textAlignVertical: state.merged("textAlignVertical"),
    textDecoration,
    textDirection: state.merged("textDirection"),
    weights: FONT_WEIGHT_NAMES,
    currentWeightLabel: weightLabel,
    activeFormatting: {
      bold: isMixed(fontWeight) ? null : fontWeight >= 600,
      italic: isMixed(italic) ? null : italic,
      strikethrough: isMixed(textDecoration)
        ? null
        : textDecoration === "STRIKETHROUGH",
      underline: isMixed(textDecoration)
        ? null
        : textDecoration === "UNDERLINE",
    },
    setAlign,
    setDirection,
    setFamily,
    setWeight,
    toggleBold,
    toggleDecoration,
    toggleItalic,
    commitProp,
    previewProp,
    updateProp,
  }
}
