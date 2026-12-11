import { Plus } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

export function InspectorAddButton({
  className,
  label,
  onClick,
}: {
  className?: string
  label: string
  onClick: () => void
}) {
  return (
    <Button
      aria-label={label}
      className={cn(
        "w-full justify-center gap-1.5 border border-dashed border-border bg-background/45 text-muted-foreground hover:border-muted-foreground/45 hover:bg-accent hover:text-foreground",
        className
      )}
      onClick={onClick}
      size="sm"
      type="button"
      variant="ghost"
    >
      <Plus className="size-3.5" />
      {label}
    </Button>
  )
}
