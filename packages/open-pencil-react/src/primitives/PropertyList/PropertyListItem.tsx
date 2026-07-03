import { useMemo, type ReactNode } from "react"

import { usePropertyList, type PropertyListItem as Item } from "./context"

export type PropertyListItemActions = {
  patch: (changes: Partial<Item>) => void
  remove: () => void
  toggleVisibility: () => void
  update: (item: Item) => void
}

export type PropertyListItemRenderProps = {
  actions: PropertyListItemActions
  index: number
  item: Item | null
}

export type PropertyListItemProps = {
  children: (props: PropertyListItemRenderProps) => ReactNode
  index: number
}

export function PropertyListItem({ children, index }: PropertyListItemProps) {
  const context = usePropertyList()
  const item = context.items[index] ?? null
  const actions = useMemo<PropertyListItemActions>(
    () => ({
      patch: (changes) => context.patch(index, changes),
      remove: () => context.remove(index),
      toggleVisibility: () => context.toggleVisibility(index),
      update: (nextItem) => context.update(index, nextItem),
    }),
    [context, index]
  )

  return children({ actions, index, item })
}
