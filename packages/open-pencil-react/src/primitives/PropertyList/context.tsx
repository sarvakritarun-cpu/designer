import { createContext, useContext } from "react"

import type { Editor } from "@open-pencil/core/editor"
import type {
  Effect,
  Fill,
  SceneNode,
  Stroke,
} from "@open-pencil/core/scene-graph"

export type ArrayPropKey = "effects" | "fills" | "strokes"
export type PropertyListItem = Effect | Fill | Stroke

export type PropertyListContextValue = {
  active: boolean
  activeNode: SceneNode | null
  editor: Editor
  isMixed: boolean
  isMulti: boolean
  items: PropertyListItem[]
  propKey: ArrayPropKey
  add: (item: PropertyListItem) => void
  remove: (index: number) => void
  update: (index: number, item: PropertyListItem) => void
  patch: (index: number, changes: Partial<PropertyListItem>) => void
  reorder: (fromIndex: number, toIndex: number) => void
  toggleVisibility: (index: number) => void
}

export const PropertyListContext =
  createContext<PropertyListContextValue | null>(null)

export function usePropertyList() {
  const context = useContext(PropertyListContext)
  if (!context) {
    throw new Error(
      "[open-pencil-react] usePropertyList() called outside <PropertyListRoot>"
    )
  }
  return context
}
