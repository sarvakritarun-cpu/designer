import { useMemo } from "react"

import { randomHex } from "@open-pencil/core/random"
import type {
  Variable,
  VariableCollection,
  VariableType,
  VariableValue,
} from "@open-pencil/core/scene-graph"

import { useEditorVersion } from "../../editor/store"
import { MIXED, useNodeProps } from "../node-props"

export type VariableBindingState = "bound" | "mixed" | "unbound"

export type UseVariableBindingOptions = {
  path: string
  search?: string
  type: VariableType
}

function getMergedBinding(
  nodes: ReturnType<typeof useNodeProps>["nodes"],
  path: string
) {
  if (nodes.length === 0) {
    return undefined
  }

  const first = nodes[0].boundVariables[path]
  for (const node of nodes.slice(1)) {
    if (node.boundVariables[path] !== first) {
      return MIXED
    }
  }

  return first
}

function createCollection(name: string): VariableCollection {
  const modeId = `mode:${randomHex(8)}`
  return {
    defaultModeId: modeId,
    id: `col:${randomHex(8)}`,
    modes: [{ modeId, name: "Default" }],
    name,
    variableIds: [],
  }
}

export function useVariableBinding({
  path,
  search = "",
  type,
}: UseVariableBindingOptions) {
  const state = useNodeProps()
  const version = useEditorVersion()
  const binding = getMergedBinding(state.nodes, path)
  const bindingState: VariableBindingState =
    binding === MIXED ? "mixed" : binding ? "bound" : "unbound"

  const variables = useMemo(() => {
    const term = search.trim().toLowerCase()
    return state.editor
      .getVariablesByType(type)
      .filter((variable) => !term || variable.name.toLowerCase().includes(term))
  }, [state.editor, search, type, version])

  function bind(variableId: string) {
    for (const node of state.nodes) {
      state.editor.bindVariable(node.id, path, variableId)
    }
    state.editor.requestRender()
  }

  function unbind() {
    for (const node of state.nodes) {
      state.editor.unbindVariable(node.id, path)
    }
    state.editor.requestRender()
  }

  function createVariable(
    name: string,
    value: VariableValue,
    collectionName = "Local variables"
  ): Variable {
    const collections = state.editor.getCollections()
    let collection =
      collections.find((candidate) => candidate.name === collectionName) ??
      (collectionName === "Local variables" ? collections[0] : undefined)
    if (!collection) {
      collection = createCollection(collectionName)
      state.editor.addCollection(collection)
    }

    const modeId = collection.defaultModeId
    const variable: Variable = {
      collectionId: collection.id,
      description: "",
      hiddenFromPublishing: false,
      id: `var:${randomHex(8)}`,
      name,
      type,
      valuesByMode: { [modeId]: value },
    }

    state.editor.addVariable(variable)
    bind(variable.id)
    return variable
  }

  return {
    ...state,
    binding,
    bindingState,
    path,
    search,
    type,
    variables,
    bind,
    createVariable,
    unbind,
  }
}
