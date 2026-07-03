import { useMemo, type ReactNode } from "react"

import type { Variable } from "@open-pencil/core/scene-graph"

import { useVariablesContext } from "./context"

export type VariableRowActions = {
  remove: () => void
  rename: (name: string) => void
}

export type VariableRowRenderProps = {
  actions: VariableRowActions
  shortName: string
  variable: Variable | null
}

export type VariableRowProps = {
  children: (props: VariableRowRenderProps) => ReactNode
  variableId: string
}

export function VariableRow({ children, variableId }: VariableRowProps) {
  const context = useVariablesContext()
  const variable = context.editor.getVariable(variableId) ?? null
  const actions = useMemo<VariableRowActions>(
    () => ({
      remove: () => context.removeVariable(variableId),
      rename: (name) => context.renameVariable(variableId, name),
    }),
    [context, variableId]
  )

  return children({
    actions,
    shortName: variable ? context.shortName(variable) : "",
    variable,
  })
}
