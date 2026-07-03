import type { Color, Fill } from "@open-pencil/core/scene-graph"

import { isMixed, useNodeProps, type MixedValue } from "../node-props"

const DEFAULT_FILL: Fill = {
  color: { r: 0, g: 0, b: 0, a: 1 },
  opacity: 1,
  type: "SOLID",
  visible: true,
}

function nextFills(fills: Fill[], index: number, fill: Fill) {
  const next = fills.slice()
  while (next.length <= index) {
    next.push({ ...DEFAULT_FILL })
  }
  next[index] = fill
  return next
}

export function useFillControls() {
  const state = useNodeProps()
  const fills = state.merged("fills") as MixedValue<Fill[]>
  const firstFill = isMixed(fills) ? fills : (fills[0] ?? null)

  function updateFill(index: number, fill: Fill, label = "Update fill") {
    if (!state.active) {
      return
    }

    const run = () => {
      for (const node of state.nodes) {
        state.editor.updateNodeWithUndo(
          node.id,
          { fills: nextFills(node.fills, index, fill) },
          label
        )
      }
    }

    if (state.nodes.length > 1) {
      state.editor.undo.runBatch(label, run)
      return
    }
    run()
  }

  function patchFill(index: number, patch: Partial<Fill>, label?: string) {
    const base = isMixed(fills) ? DEFAULT_FILL : (fills[index] ?? DEFAULT_FILL)
    updateFill(index, { ...base, ...patch }, label)
  }

  function setSolidColor(index: number, color: Color) {
    patchFill(
      index,
      { color, type: "SOLID", visible: true },
      "Update fill color"
    )
  }

  function setFillVisible(index: number, visible: boolean) {
    patchFill(index, { visible }, visible ? "Show fill" : "Hide fill")
  }

  function addFill(fill: Fill = DEFAULT_FILL) {
    state.updateAllWithUndo(
      { fills: isMixed(fills) ? [fill] : [...fills, fill] },
      "Add fill"
    )
  }

  function removeFill(index: number) {
    if (isMixed(fills)) {
      return
    }
    state.updateAllWithUndo(
      { fills: fills.filter((_, fillIndex) => fillIndex !== index) },
      "Remove fill"
    )
  }

  return {
    ...state,
    fills,
    firstFill,
    addFill,
    patchFill,
    removeFill,
    setFillVisible,
    setSolidColor,
    updateFill,
  }
}
