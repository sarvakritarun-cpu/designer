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
      className="h-8 flex-1 data-[state=on]:bg-editor-control-active data-[state=on]:text-editor-text"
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
