import { useMemo, type ReactNode } from "react"

import type {
  Variable,
  VariableType,
  VariableValue,
} from "@open-pencil/core/scene-graph"

import {
  isMixed,
  useVariableBinding,
  type VariableBindingState,
} from "../../controls"

export type VariableBindingActions = {
  bind: (variableId: string) => void
  createAndBindVariable: (name: string, value: VariableValue) => Variable
  unbind: () => void
}

export type VariableBindingRenderProps = {
  actions: VariableBindingActions
  bindingState: VariableBindingState
  boundVariable: Variable | null
  path: string
  search: string
  type: VariableType
  variables: Variable[]
}

export type VariableBindingRootProps = {
  children: (props: VariableBindingRenderProps) => ReactNode
  collectionName?: string
  path: string
  search?: string
  type: VariableType
}

export function VariableBindingRoot({
  children,
  collectionName,
  path,
  search,
  type,
}: VariableBindingRootProps) {
  const binding = useVariableBinding({ path, search, type })
  const boundVariable =
    typeof binding.binding === "string" && !isMixed(binding.binding)
      ? (binding.editor.getVariable(binding.binding) ?? null)
      : null
  const actions = useMemo<VariableBindingActions>(
    () => ({
      bind: binding.bind,
      createAndBindVariable: (name, value) =>
        binding.createVariable(name, value, collectionName),
      unbind: binding.unbind,
    }),
    [binding, collectionName]
  )

  return children({
    actions,
    bindingState: binding.bindingState,
    boundVariable,
    path,
    search: search ?? "",
    type,
    variables: binding.variables,
  })
}
