import { SquareRoundCorner } from "lucide-react"

import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorNumberField } from "../InspectorNumberField"

export function AppearanceSection({
  actions,
  cornerRadiusValue,
  hasCornerRadius,
  opacityPercent,
}: {
  actions: {
    commitCornerProp: (
      key: "cornerRadius",
      value: number,
      label?: string
    ) => void
    commitOpacity: (percent: number, label?: string) => void
    previewCornerProp: (key: "cornerRadius", value: number) => void
    previewOpacity: (percent: number) => void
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
          onChange={(value) => actions.previewOpacity(value)}
          onCommit={(value) => actions.commitOpacity(value)}
          value={opacityPercent}
        />
        {hasCornerRadius && (
          <InspectorNumberField
            label="Corner radius"
            labelIcon={<SquareRoundCorner className="size-3.5" />}
            min={0}
            onChange={(value) =>
              actions.previewCornerProp("cornerRadius", value)
            }
            onCommit={(value) =>
              actions.commitCornerProp("cornerRadius", value)
            }
            value={cornerRadiusValue}
          />
        )}
      </div>
    </InspectorDisclosure>
  )
}
