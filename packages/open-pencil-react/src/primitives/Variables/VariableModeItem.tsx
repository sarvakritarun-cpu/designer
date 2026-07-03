import { useMemo, type ReactNode } from "react"

import type { VariableCollectionMode } from "@open-pencil/core/scene-graph"

import { useVariablesContext } from "./context"

export type VariableModeItemActions = {
  duplicate: () => string | undefined
  remove: () => void
  rename: (name: string) => void
  setActive: () => void
  setDefault: () => void
  startRename: () => void
}

export type VariableModeItemRenderProps = {
  actions: VariableModeItemActions
  active: boolean
  isDefault: boolean
  mode: VariableCollectionMode | null
}

export type VariableModeItemProps = {
  children: (props: VariableModeItemRenderProps) => ReactNode
  modeId: string
}

export function VariableModeItem({ children, modeId }: VariableModeItemProps) {
  const context = useVariablesContext()
  const mode =
    context.activeModes.find((candidate) => candidate.modeId === modeId) ?? null
  const active = Boolean(
    context.activeCollection &&
    context.editor.graph.getActiveModeId(context.activeCollection.id) === modeId
  )
  const isDefault = context.activeCollection?.defaultModeId === modeId
  const actions = useMemo<VariableModeItemActions>(
    () => ({
      duplicate: () => context.duplicateMode(modeId),
      remove: () => context.removeMode(modeId),
      rename: (name) => context.renameMode(modeId, name),
      setActive: () => context.setActiveMode(modeId),
      setDefault: () => context.setDefaultMode(modeId),
      startRename: () => context.startRenameMode(modeId),
    }),
    [context, modeId]
  )

  return children({ actions, active, isDefault, mode })
}
