import { useMemo, type ReactNode } from "react"

import type { Variable, VariableValue } from "@open-pencil/core/scene-graph"

import { useVariablesContext } from "./context"

export type VariableValueCellActions = {
  update: (value: VariableValue) => void
  updateFromRaw: (raw: string) => void
}

export type VariableValueCellRenderProps = {
  actions: VariableValueCellActions
  formattedValue: string
  modeId: string
  value: VariableValue | undefined
  variable: Variable | null
}

export type VariableValueCellProps = {
  children: (props: VariableValueCellRenderProps) => ReactNode
  modeId: string
  variableId: string
}

export function VariableValueCell({
  children,
  modeId,
  variableId,
}: VariableValueCellProps) {
  const context = useVariablesContext()
  const variable = context.editor.getVariable(variableId) ?? null
  const value = variable?.valuesByMode[modeId]
  const formattedValue = variable
    ? context.formatModeValue(variable, modeId)
    : ""
  const actions = useMemo<VariableValueCellActions>(
    () => ({
      update: (nextValue) => {
        if (variable) {
          context.updateVariableValue(variable.id, modeId, nextValue)
        }
      },
      updateFromRaw: (raw) => {
        if (!variable) {
          return
        }
        const parsed = context.parseVariableValue(variable, raw)
        if (parsed !== undefined) {
          context.updateVariableValue(variable.id, modeId, parsed)
        }
      },
    }),
    [context, modeId, variable]
  )

  return children({ actions, formattedValue, modeId, value, variable })
}
