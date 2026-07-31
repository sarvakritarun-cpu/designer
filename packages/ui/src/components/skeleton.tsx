import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      data-slot="skeleton"
      className={cn(
        "animate-pulse rounded-editor-control bg-editor-control",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
