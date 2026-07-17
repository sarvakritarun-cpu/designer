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
        className={cn(
          active &&
            "border border-editor-border/50 bg-editor-control-active text-editor-text shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
        )}
        onClick={onClick}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        {children}
      </Button>
    </Tooltip>
  )
}
