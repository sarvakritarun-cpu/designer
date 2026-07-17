import { RotateCw } from "lucide-react"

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
              onChange={(value) => actions.previewProp("x", value)}
              onCommit={(value) => actions.commitProp("x", value)}
              value={xValue}
            />
            <InspectorNumberField
              label={panelMessages.y}
              onChange={(value) => actions.previewProp("y", value)}
              onCommit={(value) => actions.commitProp("y", value)}
              value={yValue}
            />
            <InspectorNumberField
              label={panelMessages.width}
              min={1}
              onChange={(value) => actions.previewProp("width", value)}
              onCommit={(value) => actions.commitProp("width", value)}
              value={wValue}
            />
            <InspectorNumberField
              label={panelMessages.height}
              min={1}
              onChange={(value) => actions.previewProp("height", value)}
              onCommit={(value) => actions.commitProp("height", value)}
              value={hValue}
            />
            <InspectorNumberField
              className="col-span-2"
              label="Rotation"
              labelIcon={<RotateCw className="size-3.5" />}
              onChange={(value) => actions.previewProp("rotation", value)}
              onCommit={(value) => actions.commitProp("rotation", value)}
              value={rotationValue}
            />
          </div>
        </InspectorDisclosure>
      )}
    </PositionControlsRoot>
  )
}
