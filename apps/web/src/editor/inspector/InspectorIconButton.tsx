import type { ReactNode } from "react"

import { Button } from "@workspace/ui/components/button"
import { Tooltip } from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

export function InspectorIconButton({
  children,
  className,
  destructive,
  disabled,
  label,
  onClick,
  size = "icon-xs",
}: {
  children: ReactNode
  className?: string
  destructive?: boolean
  disabled?: boolean
  label: string
  onClick: () => void
  size?: "icon" | "icon-xs" | "icon-sm"
}) {
  return (
    <Tooltip content={label}>
      <Button
        aria-label={label}
        className={cn(
          destructive && "text-destructive hover:bg-destructive/10",
          className
        )}
        disabled={disabled}
        onClick={onClick}
        size={size}
        type="button"
        variant="ghost"
      >
        {children}
      </Button>
    </Tooltip>
  )
}
