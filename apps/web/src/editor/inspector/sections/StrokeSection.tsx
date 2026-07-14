import { Eye, EyeOff, Plus } from "lucide-react"

import {
  PropertyListRoot,
  usePanelMessages,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import type { Stroke } from "@open-pencil/core/scene-graph"

import { solidStroke } from "../../utils/color"
import { ColorSwatchInput } from "../ColorSwatchInput"
import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorIconButton } from "../InspectorIconButton"
import { InspectorNumberField } from "../InspectorNumberField"

export function StrokeSection() {
  const panelMessages = usePanelMessages()

  return (
    <PropertyListRoot propKey="strokes">
      {({ actions, isMixed: mixed, items }) => {
        const firstStroke = items[0] as Stroke | undefined

        if (mixed) {
          return (
            <InspectorDisclosure
              kind="stroke"
              testId="inspector-stroke"
              title={panelMessages.stroke}
            >
              <div className="rounded-editor-section border border-dashed border-editor-border p-3 text-ui-control text-editor-text-muted">
                Mixed stroke values.
              </div>
            </InspectorDisclosure>
          )
        }

        if (!firstStroke) {
          return (
            <InspectorDisclosure
              kind="stroke"
              testId="inspector-stroke"
              title={panelMessages.stroke}
            >
              <Button
                className="w-full justify-start gap-2"
                onClick={() => actions.add(solidStroke(0, 0, 0))}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Plus className="size-3.5" />
                {panelMessages.addStroke}
              </Button>
            </InspectorDisclosure>
          )
        }

        return (
          <InspectorDisclosure
            kind="stroke"
            testId="inspector-stroke"
            title={panelMessages.stroke}
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ColorSwatchInput
                  color={firstStroke.color}
                  label="Stroke color"
                  onCommit={(color, previous) =>
                    actions.commitPatch(
                      0,
                      { color, visible: true } as Partial<Stroke>,
                      {
                        color: previous,
                        visible: firstStroke.visible,
                      } as Partial<Stroke>,
                      "Update stroke color"
                    )
                  }
                  onPreview={(color) =>
                    actions.previewPatch(0, {
                      color,
                      visible: true,
                    } as Partial<Stroke>)
                  }
                  onUpdate={(color) =>
                    actions.patch(0, {
                      color,
                      visible: true,
                    } as Partial<Stroke>)
                  }
                />
                <div className="min-w-0 flex-1 text-ui-control">
                  <div className="font-medium">{panelMessages.color}</div>
                  <div className="text-editor-text-muted">
                    {firstStroke.visible ? "Visible" : "Hidden"}
                  </div>
                </div>
                <InspectorIconButton
                  label={firstStroke.visible ? "Hide stroke" : "Show stroke"}
                  onClick={() => actions.toggleVisibility(0)}
                >
                  {firstStroke.visible ? <Eye /> : <EyeOff />}
                </InspectorIconButton>
              </div>
              <InspectorNumberField
                labelClassName="min-w-12 max-w-16 truncate font-medium"
                label={panelMessages.strokeWeight}
                min={0}
                onChange={(value) =>
                  actions.previewPatch(0, {
                    weight: value,
                  } as Partial<Stroke>)
                }
                onCommit={(value, previous) =>
                  actions.commitPatch(
                    0,
                    {
                      weight: value,
                    } as Partial<Stroke>,
                    {
                      weight: previous,
                    } as Partial<Stroke>,
                    "Update stroke weight"
                  )
                }
                value={firstStroke.weight}
              />
            </div>
          </InspectorDisclosure>
        )
      }}
    </PropertyListRoot>
  )
}
