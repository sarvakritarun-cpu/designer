import type { Editor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import { isInsideEditorContainerBounds } from "./geometry"

export type HitTestFns = {
  hitTestInScope: (cx: number, cy: number, deep: boolean) => SceneNode | null
  isInsideContainerBounds: (
    cx: number,
    cy: number,
    containerId: string
  ) => boolean
  hitTestSectionTitle: (cx: number, cy: number) => SceneNode | null
  hitTestComponentLabel: (cx: number, cy: number) => SceneNode | null
  hitTestFrameTitle: (cx: number, cy: number) => SceneNode | null
}

export function createHitTestFns(
  editor: Editor,
  hitTests?: Partial<
    Pick<
      HitTestFns,
      "hitTestSectionTitle" | "hitTestComponentLabel" | "hitTestFrameTitle"
    >
  >
): HitTestFns {
  const hitTestInScope = (cx: number, cy: number, deep: boolean) => {
    const scopeId = editor.state.enteredContainerId

    if (scopeId) {
      if (!editor.graph.getNode(scopeId)) {
        editor.state.enteredContainerId = null
      } else {
        return deep
          ? editor.graph.hitTestDeep(cx, cy, scopeId)
          : editor.graph.hitTest(cx, cy, scopeId)
      }
    }

    return deep
      ? editor.graph.hitTestDeep(cx, cy, editor.state.currentPageId)
      : editor.graph.hitTest(cx, cy, editor.state.currentPageId)
  }

  return {
    hitTestInScope,
    isInsideContainerBounds: (cx, cy, containerId) =>
      isInsideEditorContainerBounds(cx, cy, containerId, editor),
    hitTestSectionTitle: hitTests?.hitTestSectionTitle ?? (() => null),
    hitTestComponentLabel: hitTests?.hitTestComponentLabel ?? (() => null),
    hitTestFrameTitle: hitTests?.hitTestFrameTitle ?? (() => null),
  }
}

export function resolveHit(
  cx: number,
  cy: number,
  editor: Editor,
  fns: HitTestFns
): SceneNode | null {
  const titleHit =
    fns.hitTestFrameTitle(cx, cy) ??
    fns.hitTestSectionTitle(cx, cy) ??
    fns.hitTestComponentLabel(cx, cy)
  if (titleHit) {
    return titleHit
  }

  const hit = fns.hitTestInScope(cx, cy, false)
  if (hit) {
    return hit
  }

  const scopeId = editor.state.enteredContainerId
  if (!scopeId) {
    return null
  }

  if (fns.isInsideContainerBounds(cx, cy, scopeId)) {
    editor.clearSelection()
    return null
  }

  editor.exitContainer()
  const afterExit = fns.hitTestInScope(cx, cy, false)
  if (afterExit) {
    return afterExit
  }

  if (editor.state.enteredContainerId) {
    editor.exitContainer()
  }
  return null
}

export function updateHoveredNode(
  cx: number,
  cy: number,
  editor: Editor,
  fns: Pick<
    HitTestFns,
    "hitTestInScope" | "hitTestSectionTitle" | "hitTestComponentLabel"
  >
) {
  const hit =
    fns.hitTestSectionTitle(cx, cy) ??
    fns.hitTestComponentLabel(cx, cy) ??
    fns.hitTestInScope(cx, cy, false)

  editor.setHoveredNode(
    hit && !editor.state.selectedIds.has(hit.id) ? hit.id : null
  )
}
