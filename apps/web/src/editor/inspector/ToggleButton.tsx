import type { ReactNode } from "react"

import { Button } from "@workspace/ui/components/button"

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
    <Button
      aria-pressed={active}
      className="h-8 flex-1 rounded-lg"
      onClick={onClick}
      size="sm"
      type="button"
      variant={active ? "secondary" : "ghost"}
    >
      {children}
    </Button>
  )
}
