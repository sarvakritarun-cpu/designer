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
      className="h-8 flex-1 border border-transparent data-[state=on]:border-editor-border/50 data-[state=on]:bg-editor-control-active data-[state=on]:text-editor-text data-[state=on]:shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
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
