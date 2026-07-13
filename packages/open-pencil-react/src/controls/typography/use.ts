import { FONT_WEIGHT_NAMES, weightToStyle } from "@open-pencil/core/text"
import type { SceneNode, TextDecoration } from "@open-pencil/core/scene-graph"

import {
  areNodeValuesEqual,
  isMixed,
  mergedNodeValue,
  useNodeProps,
  type MixedValue,
} from "../node-props"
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
  const fontWeight = mergedNodeValue(
    textNodes,
    "fontWeight"
  ) as MixedValue<number>
  const italic = mergedNodeValue(textNodes, "italic") as MixedValue<boolean>
  const textDecoration = mergedNodeValue(
    textNodes,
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
    const changedNodes = textNodes.filter(
      (node) => !areNodeValuesEqual(node[key], value)
    )
    if (changedNodes.length === 0) {
      return
    }
    const apply = () => {
      for (const node of changedNodes) {
        state.editor.updateNodeWithUndo(
          node.id,
          { [key]: value },
          label ?? "Update text"
        )
      }
    }
    if (changedNodes.length > 1) {
      state.editor.undo.runBatch(label ?? "Update text", apply)
    } else {
      apply()
    }
    refreshFontAssets(key)
  }

  function previewProp<K extends TypographyPropKey>(
    key: K,
    value: SceneNode[K]
  ) {
    if (!active) {
      return
    }
    for (const node of textNodes) {
      state.editor.updateNode(node.id, { [key]: value })
    }
    state.editor.requestRender()
    refreshFontAssets(key)
  }

  function commitProp<K extends TypographyPropKey>(
    key: K,
    value: SceneNode[K],
    label?: string,
    previousValue?: SceneNode[K]
  ) {
    if (!active) {
      return
    }
    const previous = new Map<string, Partial<SceneNode>>()
    for (const node of textNodes) {
      previous.set(node.id, { [key]: previousValue ?? node[key] })
      state.editor.updateNode(node.id, { [key]: value })
    }
    const commit = () => {
      for (const node of textNodes) {
        state.editor.commitNodeUpdate(
          node.id,
          previous.get(node.id) ?? {},
          label ?? "Update text"
        )
      }
    }
    if (textNodes.length > 1) {
      state.editor.undo.runBatch(label ?? "Update text", commit)
    } else {
      commit()
    }
    refreshFontAssets(key)
  }

  function setFamily(fontFamily: string) {
    updateProp("fontFamily", fontFamily, "Update font family")
  }

  function setWeight(weight: number) {
    updateProp("fontWeight", weight, "Update font weight")
  }

  function setAlign(align: "LEFT" | "CENTER" | "RIGHT" | "JUSTIFIED") {
    updateProp(
      "textAlignHorizontal",
      align,
      `Align text ${align.toLowerCase()}`
    )
  }

  function setVerticalAlign(align: "TOP" | "CENTER" | "BOTTOM") {
    updateProp("textAlignVertical", align, `Align text ${align.toLowerCase()}`)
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
    fontFamily: mergedNodeValue(textNodes, "fontFamily") as MixedValue<string>,
    fontSize: mergedNodeValue(textNodes, "fontSize") as MixedValue<number>,
    fontWeight,
    italic,
    letterSpacing: mergedNodeValue(
      textNodes,
      "letterSpacing"
    ) as MixedValue<number>,
    lineHeight: mergedNodeValue(textNodes, "lineHeight") as MixedValue<
      number | null
    >,
    textAlignHorizontal: mergedNodeValue(textNodes, "textAlignHorizontal"),
    textAlignVertical: mergedNodeValue(textNodes, "textAlignVertical"),
    textDecoration,
    textDirection: mergedNodeValue(textNodes, "textDirection"),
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
    setVerticalAlign,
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
