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
      className="h-8 flex-1 rounded-lg data-[state=on]:bg-background data-[state=on]:shadow-sm"
      onClick={onClick}
      pressed={active}
      size="sm"
      type="button"
      variant="default"
    >
      {children}
    </Toggle>
  )
}
