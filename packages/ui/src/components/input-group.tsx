import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"

function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        "group/input-group flex h-8 w-full min-w-0 items-center overflow-hidden rounded-editor-control border border-editor-border bg-editor-control text-ui-control text-editor-text transition-[color,background-color,box-shadow] duration-150 hover:bg-editor-control-hover has-[[data-slot=input-group-control][aria-invalid=true]]:border-destructive has-[[data-slot=input-group-control][aria-invalid=true]]:ring-3 has-[[data-slot=input-group-control][aria-invalid=true]]:ring-destructive/20",
        className
      )}
      {...props}
    />
  )
}

function InputGroupInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <Input
      data-slot="input-group-control"
      className={cn(
        "h-full flex-1 rounded-none border-0 bg-transparent px-2.5 py-0 shadow-none outline-none hover:bg-transparent focus-visible:border-transparent focus-visible:ring-0",
        className
      )}
      {...props}
    />
  )
}

function InputGroupTextarea({
  className,
  ...props
}: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="input-group-control"
      className={cn(
        "flex min-h-16 w-full flex-1 resize-none bg-transparent px-2.5 py-2 text-ui-control text-editor-text outline-none placeholder:text-editor-text-muted disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

function InputGroupAddon({
  align = "inline-start",
  className,
  ...props
}: React.ComponentProps<"div"> & {
  align?: "inline-start" | "inline-end" | "block-start" | "block-end"
}) {
  return (
    <div
      data-align={align}
      data-slot="input-group-addon"
      className={cn(
        "flex shrink-0 items-center gap-1 text-editor-text-muted select-none [&_svg:not([class*='size-'])]:size-3.5",
        align === "inline-start" && "order-first pr-1 pl-2.5",
        align === "inline-end" && "order-last pr-2.5 pl-1",
        align === "block-start" && "order-first w-full px-2.5 pt-2",
        align === "block-end" && "order-last w-full px-2.5 pb-2",
        className
      )}
      {...props}
    />
  )
}

function InputGroupText({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="input-group-text"
      className={cn("text-ui-control text-editor-text-muted", className)}
      {...props}
    />
  )
}

function InputGroupButton({
  className,
  size = "icon-xs",
  variant = "ghost",
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      data-slot="input-group-button"
      size={size}
      variant={variant}
      className={cn("rounded-editor-control", className)}
      {...props}
    />
  )
}

export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
}
