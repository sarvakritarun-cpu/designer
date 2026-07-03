import { type ReactNode } from "react"

import {
  useVariablesEditor,
  type VariableEditorColumn,
  type VariableEditorRow,
  type VariablesActions,
} from "../../variables"
import { VariablesContext } from "./context"

export type VariablesRenderProps = ReturnType<typeof useVariablesEditor> & {
  actions: VariablesActions
  columns: VariableEditorColumn[]
  rows: VariableEditorRow[]
}

export type VariablesRootProps = {
  children: (props: VariablesRenderProps) => ReactNode
}

export function VariablesRoot({ children }: VariablesRootProps) {
  const state = useVariablesEditor()
  const actions: VariablesActions = {
    addCollection: state.addCollection,
    addMode: state.addMode,
    addVariable: state.addVariable,
    duplicateMode: state.duplicateMode,
    formatModeValue: state.formatModeValue,
    parseVariableValue: state.parseVariableValue,
    removeCollection: state.removeCollection,
    removeMode: state.removeMode,
    removeVariable: state.removeVariable,
    renameCollection: state.renameCollection,
    renameMode: state.renameMode,
    renameVariable: state.renameVariable,
    setActiveCollection: state.setActiveCollection,
    setActiveMode: state.setActiveMode,
    setDefaultMode: state.setDefaultMode,
    setSearchTerm: state.setSearchTerm,
    shortName: state.shortName,
    updateVariableValue: state.updateVariableValue,
  }
  const value = { ...state, actions }

  return (
    <VariablesContext.Provider value={state}>
      {children(value)}
    </VariablesContext.Provider>
  )
}
