import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorNumberField } from "../InspectorNumberField"

export function AppearanceSection({
  actions,
  cornerRadiusValue,
  hasCornerRadius,
  opacityPercent,
}: {
  actions: {
    updateCornerProp: (
      key: "cornerRadius",
      value: number,
      label?: string
    ) => void
    updateOpacity: (percent: number, label?: string) => void
  }
  cornerRadiusValue: number | symbol
  hasCornerRadius: boolean
  opacityPercent: number | symbol
}) {
  return (
    <InspectorDisclosure
      kind="style"
      testId="inspector-appearance"
      title="Style"
    >
      <div className="grid grid-cols-2 gap-2">
        <InspectorNumberField
          label="%"
          min={0}
          onCommit={(value) => actions.updateOpacity(value)}
          value={opacityPercent}
        />
        {hasCornerRadius && (
          <InspectorNumberField
            label="R"
            min={0}
            onCommit={(value) =>
              actions.updateCornerProp("cornerRadius", value)
            }
            value={cornerRadiusValue}
          />
        )}
      </div>
    </InspectorDisclosure>
  )
}
