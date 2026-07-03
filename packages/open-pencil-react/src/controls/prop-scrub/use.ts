import { useCallback, useRef } from "react"

import type { SceneNode } from "@open-pencil/core/scene-graph"

import { useNodeProps, type NodePatch } from "../node-props"

export function usePropScrub() {
  const state = useNodeProps()
  const previousRef = useRef(new Map<string, NodePatch>())

  const preview = useCallback(
    (patch: NodePatch) => {
      for (const node of state.nodes) {
        if (!previousRef.current.has(node.id)) {
          const previous: NodePatch = {}
          for (const key of Object.keys(patch) as Array<keyof SceneNode>) {
            previous[key] = node[key] as never
          }
          previousRef.current.set(node.id, previous)
        }
      }
      state.previewAll(patch)
    },
    [state]
  )

  const commit = useCallback(
    (label?: string) => {
      state.commitAll(previousRef.current, label)
      previousRef.current = new Map()
    },
    [state]
  )

  const cancel = useCallback(() => {
    for (const [nodeId, previous] of previousRef.current) {
      state.editor.updateNode(nodeId, previous)
    }
    previousRef.current = new Map()
  }, [state.editor])

  return {
    ...state,
    cancel,
    commit,
    preview,
  }
}
