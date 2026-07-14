import type { ReactNode } from "react"

import type { SceneNode } from "@open-pencil/core/scene-graph"

import { isMixed, useNodeProps } from "../../controls"
import {
  PropertyListContext,
  type ArrayPropKey,
  type PropertyListItem,
} from "./context"

export type PropertyListActions = {
  add: (item: PropertyListItem) => void
  commitPatch: (
    index: number,
    changes: Partial<PropertyListItem>,
    previousChanges: Partial<PropertyListItem>,
    label?: string
  ) => void
  remove: (index: number) => void
  update: (index: number, item: PropertyListItem) => void
  patch: (index: number, changes: Partial<PropertyListItem>) => void
  previewPatch: (index: number, changes: Partial<PropertyListItem>) => void
  reorder: (fromIndex: number, toIndex: number) => void
  toggleVisibility: (index: number) => void
}

export type PropertyListRenderProps = {
  actions: PropertyListActions
  active: boolean
  activeNode: SceneNode | null
  isMixed: boolean
  isMulti: boolean
  items: PropertyListItem[]
  propKey: ArrayPropKey
}

export type PropertyListRootProps = {
  children: (props: PropertyListRenderProps) => ReactNode
  propKey: ArrayPropKey
}

function propArray(node: SceneNode, propKey: ArrayPropKey): PropertyListItem[] {
  return node[propKey] as PropertyListItem[]
}

function updateNodeArray(
  propKey: ArrayPropKey,
  items: PropertyListItem[]
): Partial<SceneNode> {
  return { [propKey]: items } as Partial<SceneNode>
}

export function PropertyListRoot({ children, propKey }: PropertyListRootProps) {
  const state = useNodeProps()
  const merged = state.merged(propKey)
  const mixed = isMixed(merged)
  const activeNode = state.activeNode
  const items = mixed
    ? []
    : ((activeNode?.[propKey] ?? []) as PropertyListItem[])

  function targetNodes() {
    return state.isMulti ? state.nodes : activeNode ? [activeNode] : []
  }

  function add(item: PropertyListItem) {
    const nodes = targetNodes()
    if (nodes.length === 0) {
      return
    }
    const run = () => {
      for (const node of nodes) {
        const nextItems = mixed ? [item] : [...propArray(node, propKey), item]
        state.editor.updateNodeWithUndo(
          node.id,
          updateNodeArray(propKey, nextItems),
          mixed ? `Set ${propKey}` : `Add ${propKey}`
        )
      }
    }
    if (nodes.length > 1) {
      state.editor.undo.runBatch(`Add ${propKey}`, run)
      return
    }
    run()
  }

  function remove(index: number) {
    const nodes = targetNodes()
    if (nodes.length === 0) {
      return
    }
    const run = () => {
      for (const node of nodes) {
        state.editor.updateNodeWithUndo(
          node.id,
          updateNodeArray(
            propKey,
            propArray(node, propKey).filter(
              (_, itemIndex) => itemIndex !== index
            )
          ),
          `Remove ${propKey}`
        )
      }
    }
    if (nodes.length > 1) {
      state.editor.undo.runBatch(`Remove ${propKey}`, run)
      return
    }
    run()
  }

  function update(index: number, item: PropertyListItem) {
    const nodes = targetNodes()
    if (nodes.length === 0) {
      return
    }
    const run = () => {
      for (const node of nodes) {
        const nextItems = [...propArray(node, propKey)]
        if (!nextItems[index]) {
          continue
        }
        nextItems[index] = item
        state.editor.updateNodeWithUndo(
          node.id,
          updateNodeArray(propKey, nextItems),
          `Change ${propKey}`
        )
      }
    }
    if (nodes.length > 1) {
      state.editor.undo.runBatch(`Change ${propKey}`, run)
      return
    }
    run()
  }

  function patch(index: number, changes: Partial<PropertyListItem>) {
    const nodes = targetNodes()
    if (nodes.length === 0) {
      return
    }
    const run = () => {
      for (const node of nodes) {
        const nextItems = [...propArray(node, propKey)]
        if (!nextItems[index]) {
          continue
        }
        nextItems[index] = {
          ...nextItems[index],
          ...changes,
        } as PropertyListItem
        state.editor.updateNodeWithUndo(
          node.id,
          updateNodeArray(propKey, nextItems),
          `Change ${propKey}`
        )
      }
    }
    if (nodes.length > 1) {
      state.editor.undo.runBatch(`Change ${propKey}`, run)
      return
    }
    run()
  }

  function reorder(fromIndex: number, toIndex: number) {
    const nodes = targetNodes()
    if (nodes.length === 0 || fromIndex === toIndex) {
      return
    }
    const run = () => {
      for (const node of nodes) {
        const nextItems = [...propArray(node, propKey)]
        if (
          fromIndex < 0 ||
          fromIndex >= nextItems.length ||
          toIndex < 0 ||
          toIndex >= nextItems.length
        ) {
          continue
        }
        const [moved] = nextItems.splice(fromIndex, 1)
        if (!moved) {
          continue
        }
        nextItems.splice(toIndex, 0, moved)
        state.editor.updateNodeWithUndo(
          node.id,
          updateNodeArray(propKey, nextItems),
          `Reorder ${propKey}`
        )
      }
    }
    if (nodes.length > 1) {
      state.editor.undo.runBatch(`Reorder ${propKey}`, run)
      return
    }
    run()
  }

  function previewPatch(index: number, changes: Partial<PropertyListItem>) {
    const nodes = targetNodes()
    if (nodes.length === 0) {
      return
    }
    for (const node of nodes) {
      const liveNode = state.editor.getNode(node.id)
      if (!liveNode) {
        continue
      }
      const nextItems = [...propArray(liveNode, propKey)]
      if (!nextItems[index]) {
        continue
      }
      nextItems[index] = {
        ...nextItems[index],
        ...changes,
      } as PropertyListItem
      state.editor.updateNode(node.id, updateNodeArray(propKey, nextItems))
    }
  }

  function commitPatch(
    index: number,
    changes: Partial<PropertyListItem>,
    previousChanges: Partial<PropertyListItem>,
    label = `Change ${propKey}`
  ) {
    const nodes = targetNodes()
    if (nodes.length === 0) {
      return
    }
    const run = () => {
      for (const node of nodes) {
        const liveNode = state.editor.getNode(node.id)
        if (!liveNode) {
          continue
        }
        const currentItems = [...propArray(liveNode, propKey)]
        if (!currentItems[index]) {
          continue
        }

        const previousItems = [...currentItems]
        previousItems[index] = {
          ...previousItems[index],
          ...previousChanges,
        } as PropertyListItem

        const nextItems = [...currentItems]
        nextItems[index] = {
          ...nextItems[index],
          ...changes,
        } as PropertyListItem

        state.editor.updateNode(node.id, updateNodeArray(propKey, nextItems))
        state.editor.commitNodeUpdate(
          node.id,
          updateNodeArray(propKey, previousItems),
          label
        )
      }
    }

    if (nodes.length > 1) {
      state.editor.undo.runBatch(label, run)
      return
    }
    run()
  }

  function toggleVisibility(index: number) {
    const nodes = targetNodes()
    if (nodes.length === 0) {
      return
    }
    const run = () => {
      for (const node of nodes) {
        const liveNode = state.editor.getNode(node.id)
        if (!liveNode) {
          continue
        }
        const nextItems = [...propArray(liveNode, propKey)]
        const item = nextItems[index]
        if (!item) {
          continue
        }
        nextItems[index] = {
          ...item,
          visible: !item.visible,
        } as PropertyListItem
        state.editor.updateNodeWithUndo(
          node.id,
          updateNodeArray(propKey, nextItems),
          `Toggle ${propKey} visibility`
        )
      }
    }
    if (nodes.length > 1) {
      state.editor.undo.runBatch(`Toggle ${propKey} visibility`, run)
      return
    }
    run()
  }

  const actions: PropertyListActions = {
    add,
    commitPatch,
    patch,
    previewPatch,
    remove,
    reorder,
    toggleVisibility,
    update,
  }

  const context = {
    active: state.active,
    activeNode,
    editor: state.editor,
    isMixed: mixed,
    isMulti: state.isMulti,
    items,
    propKey,
    ...actions,
  }

  return (
    <PropertyListContext.Provider value={context}>
      {children({
        actions,
        active: state.active,
        activeNode,
        isMixed: mixed,
        isMulti: state.isMulti,
        items,
        propKey,
      })}
    </PropertyListContext.Provider>
  )
}
