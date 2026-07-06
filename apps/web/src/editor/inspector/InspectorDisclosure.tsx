import { useState, type ReactNode } from "react"
import { ChevronDown } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

export function InspectorDisclosure({
  children,
  className,
  defaultOpen = false,
  summary,
  testId,
  title,
}: {
  children: ReactNode
  className?: string
  defaultOpen?: boolean
  summary?: ReactNode
  testId?: string
  title: string
}) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <section
      className={cn("border-t border-border/70 first:border-t-0", className)}
      data-testid={testId}
    >
      <button
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2 px-4 py-2 text-left"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            {title}
          </span>
          {summary && <span className="mt-1 block">{summary}</span>}
        </span>
        <ChevronDown
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  )
}
