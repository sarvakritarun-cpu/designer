import type { ReactNode } from "react"

import { Button } from "@workspace/ui/components/button"
import { Tooltip } from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

export function InspectorIconButton({
  children,
  destructive,
  disabled,
  label,
  onClick,
}: {
  children: ReactNode
  destructive?: boolean
  disabled?: boolean
  label: string
  onClick: () => void
}) {
  return (
    <Tooltip content={label}>
      <Button
        aria-label={label}
        className={cn(
          destructive && "text-destructive hover:bg-destructive/10"
        )}
        disabled={disabled}
        onClick={onClick}
        size="icon-xs"
        type="button"
        variant="ghost"
      >
        {children}
      </Button>
    </Tooltip>
  )
}
