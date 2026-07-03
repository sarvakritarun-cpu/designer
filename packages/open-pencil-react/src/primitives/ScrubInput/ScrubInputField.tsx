import { type InputHTMLAttributes } from "react"

import { useScrubInput } from "./context"

export type ScrubInputFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "onBlur" | "onChange" | "onKeyDown" | "ref" | "type" | "value"
>

export function ScrubInputField(props: ScrubInputFieldProps) {
  const context = useScrubInput()

  if (!context.editing) {
    return null
  }

  return (
    <input
      {...props}
      onBlur={context.commitEdit}
      onChange={context.liveUpdate}
      onKeyDown={context.keydown}
      ref={context.inputRef}
      type="number"
      value={context.inputValue}
    />
  )
}
