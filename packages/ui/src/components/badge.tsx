/* eslint-disable react-refresh/only-export-components */
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@workspace/ui/lib/utils"

const badgeVariants = cva(
  "inline-flex h-5 shrink-0 items-center justify-center gap-1 rounded-editor-control border px-1.5 text-ui-meta font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        destructive:
          "border-destructive/20 bg-destructive/10 text-destructive dark:bg-destructive/20",
        outline: "border-editor-border bg-transparent text-editor-text",
        secondary:
          "border-transparent bg-editor-control text-editor-text-muted",
        success:
          "border-emerald-600/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
      },
    },
    defaultVariants: { variant: "default" },
  }
)

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
