import type { ReactNode } from "react"

import { Button } from "@workspace/ui/components/button"
import { Tooltip } from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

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
        className={cn(active && "bg-editor-control-active text-editor-text")}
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
