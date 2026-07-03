import { type ReactNode } from "react"

import type { Color } from "@open-pencil/core/scene-graph"

import {
  VariableBindingRoot,
  type VariableBindingRenderProps,
} from "./VariableBindingRoot"

export type ColorVariableBindingRootProps = {
  children: (
    props: VariableBindingRenderProps & {
      createAndBindColor: (name: string, color: Color) => void
    }
  ) => ReactNode
  path?: string
  search?: string
}

export function ColorVariableBindingRoot({
  children,
  path = "fills/0/color",
  search,
}: ColorVariableBindingRootProps) {
  return (
    <VariableBindingRoot
      collectionName="Colors"
      path={path}
      search={search}
      type="COLOR"
    >
      {(props) =>
        children({
          ...props,
          createAndBindColor: (name, color) => {
            props.actions.createAndBindVariable(name, color)
          },
        })
      }
    </VariableBindingRoot>
  )
}
