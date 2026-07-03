import { useVariableBinding } from "../variable-binding"

export type NumberVariablePath =
  | "bottomLeftRadius"
  | "bottomRightRadius"
  | "cornerRadius"
  | "counterAxisSpacing"
  | "fontSize"
  | "fontWeight"
  | "height"
  | "itemSpacing"
  | "letterSpacing"
  | "lineHeight"
  | "maxHeight"
  | "maxWidth"
  | "minHeight"
  | "minWidth"
  | "opacity"
  | "paddingBottom"
  | "paddingLeft"
  | "paddingRight"
  | "paddingTop"
  | "strokes/0/weight"
  | "topLeftRadius"
  | "topRightRadius"
  | "width"
  | "x"
  | "y"

export type UseNumberVariableBindingOptions = {
  path?: NumberVariablePath
  search?: string
}

export function useNumberVariableBinding({
  path = "width",
  search,
}: UseNumberVariableBindingOptions = {}) {
  const binding = useVariableBinding({ path, search, type: "FLOAT" })

  return {
    ...binding,
    createNumberVariable(name: string, value: number) {
      return binding.createVariable(name, value, "Numbers")
    },
  }
}
