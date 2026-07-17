import {
  ScrubInputDisplay,
  ScrubInputField,
  ScrubInputRoot,
} from "@workspace/open-pencil-react"
import type { ReactNode } from "react"
import {
  InputGroup,
  InputGroupAddon,
} from "@workspace/ui/components/input-group"

export function InspectorNumberField({
  className,
  label,
  labelAlign = "inline-start",
  labelClassName,
  labelIcon,
  max,
  min,
  onChange,
  onCommit,
  step = 1,
  suffix,
  value,
}: {
  className?: string
  labelAlign?: "inline-end" | "inline-start"
  labelClassName?: string
  labelIcon?: ReactNode
  label: string
  max?: number
  min?: number
  onChange?: (value: number) => void
  onCommit: (value: number, previous: number) => void
  step?: number
  suffix?: string
  value: number | symbol
}) {
  return (
    <ScrubInputRoot
      max={max}
      min={min}
      onChange={onChange}
      onCommit={(nextValue, previousValue) =>
        onCommit(nextValue, previousValue)
      }
      step={step}
      value={value}
    >
      {({ actions }) => (
        <InputGroup className={className}>
          <div className="min-w-0 flex-1 pr-2.5 tabular-nums">
            <ScrubInputDisplay
              aria-label={label}
              className="flex h-full w-full cursor-ew-resize items-center truncate outline-none"
              data-slot="input-group-control"
              role="button"
              tabIndex={0}
            >
              {({ isMixed: mixed, placeholder, value: displayValue }) =>
                mixed ? placeholder : `${displayValue}${suffix ?? ""}`
              }
            </ScrubInputDisplay>
            <ScrubInputField
              aria-label={label}
              className="h-full w-full bg-transparent outline-none"
              data-slot="input-group-control"
              max={max}
              min={min}
              step={step}
            />
          </div>
          {!suffix && (
            <InputGroupAddon
              align={labelAlign}
              className={
                labelClassName ?? "max-w-16 min-w-7 truncate font-medium"
              }
              onPointerDown={(event) => {
                event.preventDefault()
                actions.startEdit()
              }}
            >
              {labelIcon ? (
                <span
                  aria-hidden="true"
                  className="grid size-4 place-items-center"
                >
                  {labelIcon}
                </span>
              ) : (
                label
              )}
            </InputGroupAddon>
          )}
        </InputGroup>
      )}
    </ScrubInputRoot>
  )
}
