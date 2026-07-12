import type { SceneNode } from "@open-pencil/core/scene-graph"

import { useNodeProps, type MixedValue } from "../node-props"

type NumericPositionKey = "x" | "y" | "width" | "height" | "rotation"

type AlignAxis = "horizontal" | "vertical"
type AlignMode = "min" | "center" | "max"

export function usePosition() {
  const state = useNodeProps()

  function updateProp(key: NumericPositionKey, value: number, label?: string) {
    state.updateAllWithUndo({ [key]: value }, label ?? `Update ${key}`)
  }

  function previewProp(key: NumericPositionKey, value: number) {
    state.previewAll({ [key]: value })
  }

  function commitProp(
    key: NumericPositionKey,
    value: number,
    label?: string,
    previousValue?: number
  ) {
    const previous = new Map<string, Partial<SceneNode>>()
    for (const node of state.nodes) {
      previous.set(node.id, { [key]: previousValue ?? node[key] })
      state.editor.updateNode(node.id, { [key]: value })
    }
    state.commitAll(previous, label ?? `Update ${key}`)
  }

  return {
    ...state,
    x: state.merged("x") as MixedValue<number>,
    y: state.merged("y") as MixedValue<number>,
    width: state.merged("width") as MixedValue<number>,
    height: state.merged("height") as MixedValue<number>,
    rotation: state.merged("rotation") as MixedValue<number>,
    align(axis: AlignAxis, align: AlignMode) {
      state.editor.alignNodes(state.ids, axis, align)
    },
    flip(axis: AlignAxis) {
      state.editor.flipNodes(state.ids, axis)
    },
    rotate(degrees: number) {
      state.editor.rotateNodes(state.ids, degrees)
    },
    updateProp,
    previewProp,
    commitProp,
  }
}
