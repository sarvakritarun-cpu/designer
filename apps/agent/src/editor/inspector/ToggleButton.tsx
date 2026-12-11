import type { ReactNode } from "react"

import { Toggle } from "@workspace/ui/components/toggle"

export function ToggleButton({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <Toggle
      className="min-w-0 flex-1"
      onClick={onClick}
      pressed={active}
      size="sm"
      type="button"
    >
      {children}
    </Toggle>
  )
}
