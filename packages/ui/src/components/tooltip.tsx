import type { ReactElement, ReactNode } from "react"
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"

import { cn } from "@workspace/ui/lib/utils"

export function Tooltip({
  children,
  className,
  content,
}: {
  children: ReactElement
  className?: string
  content: ReactNode
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger closeOnClick render={children} />
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner className="z-50" sideOffset={8}>
          <TooltipPrimitive.Popup
            className={cn(
              "origin-(--transform-origin) rounded-editor-control border border-editor-border bg-popover px-2 py-1 text-ui-control font-medium whitespace-nowrap text-popover-foreground shadow-editor-popover transition-[transform,opacity] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
              className
            )}
            role="tooltip"
          >
            {content}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

export function TooltipProvider({ children }: { children: ReactNode }) {
  return (
    <TooltipPrimitive.Provider closeDelay={80} delay={400} timeout={300}>
      {children}
    </TooltipPrimitive.Provider>
  )
}
