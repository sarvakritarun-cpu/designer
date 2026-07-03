import { useMemo, type ReactNode } from "react"

import type { VariableCollection } from "@open-pencil/core/scene-graph"

import { useVariablesContext } from "./context"

export type VariableCollectionItemActions = {
  remove: () => void
  rename: (name: string) => void
  select: () => void
  startRename: () => void
}

export type VariableCollectionItemRenderProps = {
  actions: VariableCollectionItemActions
  active: boolean
  collection: VariableCollection | null
}

export type VariableCollectionItemProps = {
  children: (props: VariableCollectionItemRenderProps) => ReactNode
  collectionId: string
}

export function VariableCollectionItem({
  children,
  collectionId,
}: VariableCollectionItemProps) {
  const context = useVariablesContext()
  const collection =
    context.collections.find((candidate) => candidate.id === collectionId) ??
    null
  const active = context.activeCollectionId === collectionId
  const actions = useMemo<VariableCollectionItemActions>(
    () => ({
      remove: () => context.removeCollection(collectionId),
      rename: (name) => context.renameCollection(collectionId, name),
      select: () => context.setActiveCollection(collectionId),
      startRename: () => context.startRenameCollection(collectionId),
    }),
    [collectionId, context]
  )

  return children({ actions, active, collection })
}
