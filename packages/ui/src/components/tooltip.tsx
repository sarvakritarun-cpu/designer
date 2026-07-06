import type { ReactNode } from "react"

import { cn } from "@workspace/ui/lib/utils"

export function Tooltip({
  children,
  className,
  content,
}: {
  children: ReactNode
  className?: string
  content: ReactNode
}) {
  return (
    <span className={cn("group/tooltip relative inline-flex", className)}>
      {children}
      <span
        className="pointer-events-none absolute top-full left-1/2 z-50 mt-2 hidden max-w-56 -translate-x-1/2 rounded-md border border-border bg-popover px-2 py-1 text-xs font-medium whitespace-nowrap text-popover-foreground shadow-lg group-focus-within/tooltip:block group-hover/tooltip:block"
        role="tooltip"
      >
        {content}
      </span>
    </span>
  )
}
