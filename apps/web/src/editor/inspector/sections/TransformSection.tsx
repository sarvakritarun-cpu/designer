import {
  PositionControlsRoot,
  usePanelMessages,
} from "@workspace/open-pencil-react"

import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorNumberField } from "../InspectorNumberField"

export function TransformSection() {
  const panelMessages = usePanelMessages()

  return (
    <PositionControlsRoot>
      {({ actions, hValue, rotationValue, wValue, xValue, yValue }) => (
        <InspectorDisclosure
          kind="transform"
          testId="inspector-transform"
          title="Transform"
        >
          <div className="grid grid-cols-2 gap-2">
            <InspectorNumberField
              label={panelMessages.x}
              onCommit={(value) => actions.updateProp("x", value)}
              value={xValue}
            />
            <InspectorNumberField
              label={panelMessages.y}
              onCommit={(value) => actions.updateProp("y", value)}
              value={yValue}
            />
            <InspectorNumberField
              label={panelMessages.width}
              min={1}
              onCommit={(value) => actions.updateProp("width", value)}
              value={wValue}
            />
            <InspectorNumberField
              label={panelMessages.height}
              min={1}
              onCommit={(value) => actions.updateProp("height", value)}
              value={hValue}
            />
            <InspectorNumberField
              className="col-span-2"
              label="Rot"
              onCommit={(value) => actions.updateProp("rotation", value)}
              value={rotationValue}
            />
          </div>
        </InspectorDisclosure>
      )}
    </PositionControlsRoot>
  )
}
