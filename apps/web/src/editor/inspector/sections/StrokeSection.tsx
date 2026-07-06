import { Eye, EyeOff, Plus } from "lucide-react"

import {
  PropertyListRoot,
  usePanelMessages,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import type { Stroke } from "@open-pencil/core/scene-graph"

import { cssColor, solidStroke } from "../../utils/color"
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
              summary={
                <span className="text-xs text-muted-foreground">Mixed</span>
              }
              testId="inspector-stroke"
              title={panelMessages.stroke}
            >
              <div className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
                Mixed stroke values.
              </div>
            </InspectorDisclosure>
          )
        }

        if (!firstStroke) {
          return (
            <InspectorDisclosure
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
            summary={
              <span className="flex items-center gap-2 text-xs text-foreground">
                <span
                  className="size-4 rounded-md border border-border/80"
                  style={{ backgroundColor: cssColor(firstStroke.color) }}
                />
                <span>{firstStroke.weight}px</span>
              </span>
            }
            testId="inspector-stroke"
            title={panelMessages.stroke}
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ColorSwatchInput
                  color={firstStroke.color}
                  label="Stroke color"
                  onUpdate={(color) =>
                    actions.patch(0, {
                      color,
                      visible: true,
                    } as Partial<Stroke>)
                  }
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-medium">{panelMessages.color}</div>
                  <div className="text-muted-foreground">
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
                label={panelMessages.strokeWeight}
                min={0}
                onCommit={(value) =>
                  actions.patch(0, {
                    weight: value,
                  } as Partial<Stroke>)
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
