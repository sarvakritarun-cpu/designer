import { useMemo } from "react"

import type { Variable } from "@open-pencil/core/scene-graph"

import { useVariablesDialogState } from "../dialog/use"

export type VariableEditorColumn = {
  id: string
  header: string
  kind: "actions" | "mode" | "name"
  modeId?: string
}

export type VariableEditorRow = {
  id: string
  shortName: string
  variable: Variable
}

export function useVariablesEditor() {
  const state = useVariablesDialogState()
  const columns = useMemo<VariableEditorColumn[]>(
    () => [
      { id: "name", header: "Name", kind: "name" },
      ...state.activeModes.map((mode) => ({
        id: `mode-${mode.modeId}`,
        header: mode.name,
        kind: "mode" as const,
        modeId: mode.modeId,
      })),
      { id: "actions", header: "", kind: "actions" },
    ],
    [state.activeModes]
  )
  const rows = useMemo<VariableEditorRow[]>(
    () =>
      state.variables.map((variable) => ({
        id: variable.id,
        shortName: state.shortName(variable),
        variable,
      })),
    [state]
  )

  return {
    ...state,
    columns,
    rows,
  }
}
