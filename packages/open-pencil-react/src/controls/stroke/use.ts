import type { Color, Stroke } from "@open-pencil/core/scene-graph"

import { isMixed, useNodeProps, type MixedValue } from "../node-props"
import { DEFAULT_STROKE } from "./helpers"

function nextStrokes(strokes: Stroke[], index: number, stroke: Stroke) {
  const next = strokes.slice()
  while (next.length <= index) {
    next.push({ ...DEFAULT_STROKE })
  }
  next[index] = stroke
  return next
}

export function useStrokeControls() {
  const state = useNodeProps()
  const strokes = state.merged("strokes") as MixedValue<Stroke[]>
  const firstStroke = isMixed(strokes) ? strokes : (strokes[0] ?? null)

  function updateStroke(
    index: number,
    stroke: Stroke,
    label = "Update stroke"
  ) {
    if (!state.active) {
      return
    }

    const run = () => {
      for (const node of state.nodes) {
        state.editor.updateNodeWithUndo(
          node.id,
          { strokes: nextStrokes(node.strokes, index, stroke) },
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

  function patchStroke(index: number, patch: Partial<Stroke>, label?: string) {
    const base = isMixed(strokes)
      ? DEFAULT_STROKE
      : (strokes[index] ?? DEFAULT_STROKE)
    updateStroke(index, { ...base, ...patch }, label)
  }

  function setStrokeColor(index: number, color: Color) {
    patchStroke(index, { color, visible: true }, "Update stroke color")
  }

  function setStrokeVisible(index: number, visible: boolean) {
    patchStroke(index, { visible }, visible ? "Show stroke" : "Hide stroke")
  }

  function setStrokeWeight(index: number, weight: number) {
    patchStroke(index, { weight }, "Update stroke weight")
  }

  function addStroke(stroke: Stroke = DEFAULT_STROKE) {
    state.updateAllWithUndo(
      { strokes: isMixed(strokes) ? [stroke] : [...strokes, stroke] },
      "Add stroke"
    )
  }

  function removeStroke(index: number) {
    if (isMixed(strokes)) {
      return
    }
    state.updateAllWithUndo(
      { strokes: strokes.filter((_, strokeIndex) => strokeIndex !== index) },
      "Remove stroke"
    )
  }

  return {
    ...state,
    firstStroke,
    strokes,
    addStroke,
    patchStroke,
    removeStroke,
    setStrokeColor,
    setStrokeVisible,
    setStrokeWeight,
    updateStroke,
  }
}
