import {
  ScrubInputDisplay,
  ScrubInputField,
  ScrubInputRoot,
} from "@workspace/open-pencil-react"
import { cn } from "@workspace/ui/lib/utils"

export function InspectorNumberField({
  className,
  label,
  min,
  onCommit,
  step = 1,
  value,
}: {
  className?: string
  label: string
  min?: number
  onCommit: (value: number) => void
  step?: number
  value: number | symbol
}) {
  return (
    <ScrubInputRoot
      min={min}
      onCommit={(nextValue) => onCommit(nextValue)}
      step={step}
      value={value}
    >
      {() => (
        <label
          className={cn(
            "flex h-8 min-w-0 items-center gap-1 rounded-editor-control border border-editor-border bg-editor-control px-2.5 text-ui-control text-editor-text transition-[color,background-color,border-color,box-shadow] duration-150 focus-within:border-editor-focus focus-within:ring-3 focus-within:ring-editor-focus/25 hover:bg-editor-control-hover",
            className
          )}
        >
          <span className="w-7 shrink-0 font-medium text-editor-text-muted">
            {label}
          </span>
          <div className="min-w-0 flex-1 tabular-nums">
            <ScrubInputDisplay
              aria-label={label}
              className="flex h-full cursor-ew-resize items-center truncate"
              role="button"
              tabIndex={0}
            >
              {({ isMixed: mixed, placeholder, value: displayValue }) =>
                mixed ? placeholder : displayValue
              }
            </ScrubInputDisplay>
            <ScrubInputField
              aria-label={label}
              className="h-full w-full bg-transparent outline-none"
              min={min}
              step={step}
            />
          </div>
        </label>
      )}
    </ScrubInputRoot>
  )
}
