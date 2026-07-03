import { type HTMLAttributes, type ReactNode } from "react"

import { useScrubInput } from "./context"

export type ScrubInputDisplayRenderProps = {
  isMixed: boolean
  placeholder: string
  value: string
}

export type ScrubInputDisplayProps = Omit<
  HTMLAttributes<HTMLSpanElement>,
  "children"
> & {
  children?: (props: ScrubInputDisplayRenderProps) => ReactNode
}

export function ScrubInputDisplay({
  children,
  ...props
}: ScrubInputDisplayProps) {
  const context = useScrubInput()

  if (context.editing) {
    return null
  }

  return (
    <span {...props} onPointerDown={context.startScrub}>
      {children
        ? children({
            isMixed: context.isMixed,
            placeholder: context.placeholder,
            value: context.displayValue,
          })
        : context.isMixed
          ? context.placeholder
          : context.displayValue}
    </span>
  )
}
