import type { ReactNode } from "react"

import { Button } from "@workspace/ui/components/button"
import { Tooltip } from "@workspace/ui/components/tooltip"

export function ToolButton({
  active,
  children,
  label,
  onClick,
}: {
  active?: boolean
  children: ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <Tooltip content={label}>
      <Button
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        size="icon-sm"
        type="button"
        variant={active ? "secondary" : "ghost"}
      >
        {children}
      </Button>
    </Tooltip>
  )
}
