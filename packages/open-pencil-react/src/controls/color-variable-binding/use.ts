import type { Color } from "@open-pencil/core/scene-graph"

import { useVariableBinding } from "../variable-binding"

export type UseColorVariableBindingOptions = {
  path?: string
  search?: string
}

export function useColorVariableBinding({
  path = "fills/0/color",
  search,
}: UseColorVariableBindingOptions = {}) {
  const binding = useVariableBinding({ path, search, type: "COLOR" })

  return {
    ...binding,
    createColorVariable(name: string, color: Color) {
      return binding.createVariable(name, color, "Colors")
    },
  }
}
