import { type ReactNode } from "react"

import type { NumberVariablePath } from "../../controls"
import {
  VariableBindingRoot,
  type VariableBindingRenderProps,
} from "./VariableBindingRoot"

export type NumberVariableBindingRootProps = {
  children: (
    props: VariableBindingRenderProps & {
      createAndBindNumber: (name: string, value: number) => void
    }
  ) => ReactNode
  path?: NumberVariablePath
  search?: string
}

export function NumberVariableBindingRoot({
  children,
  path = "width",
  search,
}: NumberVariableBindingRootProps) {
  return (
    <VariableBindingRoot
      collectionName="Numbers"
      path={path}
      search={search}
      type="FLOAT"
    >
      {(props) =>
        children({
          ...props,
          createAndBindNumber: (name, value) => {
            props.actions.createAndBindVariable(name, value)
          },
        })
      }
    </VariableBindingRoot>
  )
}
