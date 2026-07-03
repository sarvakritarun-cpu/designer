import type {
  LayoutAlign,
  LayoutCounterAlign,
  LayoutMode,
  LayoutSizing,
} from "@open-pencil/core/scene-graph"

import { useNodeProps, type MixedValue } from "../node-props"
import { canHaveLayout, isAutoLayoutMode } from "./helpers"

type LayoutNumberKey =
  | "counterAxisSpacing"
  | "gridColumnGap"
  | "gridRowGap"
  | "itemSpacing"
  | "paddingBottom"
  | "paddingLeft"
  | "paddingRight"
  | "paddingTop"

type LayoutKey =
  | "counterAxisAlign"
  | "counterAxisSizing"
  | "layoutMode"
  | "primaryAxisAlign"
  | "primaryAxisSizing"

export function useLayout() {
  const state = useNodeProps()
  const layoutMode = state.merged("layoutMode") as MixedValue<LayoutMode>

  function setLayoutMode(mode: LayoutMode) {
    for (const node of state.nodes) {
      state.editor.setLayoutMode(node.id, mode)
    }
  }

  function updateNumber(key: LayoutNumberKey, value: number) {
    state.updateAllWithUndo({ [key]: value }, "Update layout")
  }

  function updateProp(
    key: LayoutKey,
    value: LayoutAlign | LayoutCounterAlign | LayoutMode | LayoutSizing
  ) {
    if (key === "layoutMode") {
      setLayoutMode(value as LayoutMode)
      return
    }
    state.updateAllWithUndo({ [key]: value }, "Update layout")
  }

  return {
    ...state,
    canHaveLayout: state.nodes.some(canHaveLayout),
    isAutoLayout:
      layoutMode !== null && typeof layoutMode !== "symbol"
        ? isAutoLayoutMode(layoutMode)
        : false,
    layoutMode,
    counterAxisAlign: state.merged("counterAxisAlign"),
    counterAxisSizing: state.merged("counterAxisSizing"),
    gridColumnGap: state.merged("gridColumnGap") as MixedValue<number>,
    gridRowGap: state.merged("gridRowGap") as MixedValue<number>,
    itemSpacing: state.merged("itemSpacing") as MixedValue<number>,
    paddingBottom: state.merged("paddingBottom") as MixedValue<number>,
    paddingLeft: state.merged("paddingLeft") as MixedValue<number>,
    paddingRight: state.merged("paddingRight") as MixedValue<number>,
    paddingTop: state.merged("paddingTop") as MixedValue<number>,
    primaryAxisAlign: state.merged("primaryAxisAlign"),
    primaryAxisSizing: state.merged("primaryAxisSizing"),
    setLayoutMode,
    updateNumber,
    updateProp,
  }
}
