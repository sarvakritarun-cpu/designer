import type { Effect } from "@open-pencil/core/scene-graph"

import { isMixed, useNodeProps, type MixedValue } from "../node-props"
import { DEFAULT_EFFECT } from "./helpers"

function nextEffects(effects: Effect[], index: number, effect: Effect) {
  const next = effects.slice()
  while (next.length <= index) {
    next.push({ ...DEFAULT_EFFECT })
  }
  next[index] = effect
  return next
}

export function useEffectsControls() {
  const state = useNodeProps()
  const effects = state.merged("effects") as MixedValue<Effect[]>
  const firstEffect = isMixed(effects) ? effects : (effects[0] ?? null)

  function updateEffect(
    index: number,
    effect: Effect,
    label = "Update effect"
  ) {
    const run = () => {
      for (const node of state.nodes) {
        state.editor.updateNodeWithUndo(
          node.id,
          { effects: nextEffects(node.effects, index, effect) },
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

  function patchEffect(index: number, patch: Partial<Effect>, label?: string) {
    const base = isMixed(effects)
      ? DEFAULT_EFFECT
      : (effects[index] ?? DEFAULT_EFFECT)
    updateEffect(index, { ...base, ...patch }, label)
  }

  function addEffect(effect: Effect = DEFAULT_EFFECT) {
    state.updateAllWithUndo(
      { effects: isMixed(effects) ? [effect] : [...effects, effect] },
      "Add effect"
    )
  }

  function removeEffect(index: number) {
    if (isMixed(effects)) {
      return
    }
    state.updateAllWithUndo(
      { effects: effects.filter((_, effectIndex) => effectIndex !== index) },
      "Remove effect"
    )
  }

  function setEffectVisible(index: number, visible: boolean) {
    patchEffect(index, { visible }, visible ? "Show effect" : "Hide effect")
  }

  return {
    ...state,
    effects,
    firstEffect,
    addEffect,
    patchEffect,
    removeEffect,
    setEffectVisible,
    updateEffect,
  }
}
