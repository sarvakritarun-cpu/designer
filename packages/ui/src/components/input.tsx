import { Input as InputPrimitive } from "@base-ui/react/input"
import * as React from "react"

import { cn } from "@workspace/ui/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-editor-control border border-editor-border bg-editor-control px-2.5 py-1 text-ui-control text-editor-text transition-[color,background-color,border-color,box-shadow] duration-150 outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-ui-control file:font-medium file:text-editor-text placeholder:text-editor-text-muted hover:bg-editor-control-hover focus-visible:border-editor-focus focus-visible:ring-1 focus-visible:ring-editor-focus/25 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
