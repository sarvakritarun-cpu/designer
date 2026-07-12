import {
  ScrubInputDisplay,
  ScrubInputField,
  ScrubInputRoot,
} from "@workspace/open-pencil-react"
import {
  InputGroup,
  InputGroupAddon,
} from "@workspace/ui/components/input-group"

export function InspectorNumberField({
  className,
  label,
  labelClassName,
  min,
  onChange,
  onCommit,
  step = 1,
  value,
}: {
  className?: string
  labelClassName?: string
  label: string
  min?: number
  onChange?: (value: number) => void
  onCommit: (value: number, previous: number) => void
  step?: number
  value: number | symbol
}) {
  return (
    <ScrubInputRoot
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
                mixed ? placeholder : displayValue
              }
            </ScrubInputDisplay>
            <ScrubInputField
              aria-label={label}
              className="h-full w-full bg-transparent outline-none"
              data-slot="input-group-control"
              min={min}
              step={step}
            />
          </div>
          <InputGroupAddon
            align="inline-start"
            className={
              labelClassName ?? "max-w-16 min-w-7 truncate font-medium"
            }
            onPointerDown={(event) => {
              event.preventDefault()
              actions.startEdit()
            }}
          >
            {label}
          </InputGroupAddon>
        </InputGroup>
      )}
    </ScrubInputRoot>
  )
}
