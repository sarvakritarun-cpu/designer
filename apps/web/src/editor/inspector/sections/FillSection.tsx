import { Eye, EyeOff, Plus, X } from "lucide-react"

import {
  FillPickerRoot,
  GradientEditorBar,
  GradientEditorRoot,
  GradientEditorStop,
  PropertyListRoot,
  usePanelMessages,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { cn } from "@workspace/ui/lib/utils"
import type { Fill } from "@open-pencil/core/scene-graph"

import { cssColor, solidFill } from "../../utils/color"
import { ColorSwatchInput } from "../ColorSwatchInput"
import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorIconButton } from "../InspectorIconButton"
import { ToggleButton } from "../ToggleButton"

function formatCategory(category: string) {
  return category.charAt(0).toUpperCase() + category.slice(1)
}

export function FillSection() {
  const panelMessages = usePanelMessages()

  return (
    <PropertyListRoot propKey="fills">
      {({ actions, isMixed: mixed, items }) => {
        const firstFill = items[0] as Fill | undefined
        const solidColor = firstFill?.type === "SOLID" ? firstFill.color : null

        if (mixed) {
          return (
            <InspectorDisclosure
              kind="fill"
              testId="inspector-fill"
              title={panelMessages.fill}
            >
              <div className="rounded-editor-section border border-dashed border-editor-border p-3 text-ui-control text-editor-text-muted">
                Mixed fill values.
              </div>
            </InspectorDisclosure>
          )
        }

        if (!firstFill) {
          return (
            <InspectorDisclosure
              kind="fill"
              testId="inspector-fill"
              title={panelMessages.fill}
            >
              <Button
                className="w-full justify-start gap-2"
                onClick={() => actions.add(solidFill(0, 0, 0))}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Plus className="size-3.5" />
                {panelMessages.addFill}
              </Button>
            </InspectorDisclosure>
          )
        }

        return (
          <FillPickerRoot
            fill={firstFill}
            onUpdate={(fill) => actions.update(0, fill)}
          >
            {({ actions: fillActions, category, swatchBg }) => (
              <InspectorDisclosure
                kind="fill"
                testId="inspector-fill"
                title={panelMessages.fill}
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    {solidColor ? (
                      <ColorSwatchInput
                        color={solidColor}
                        label="Fill color"
                        onUpdate={(color) =>
                          actions.patch(0, {
                            color,
                            type: "SOLID",
                            visible: true,
                          } as Partial<Fill>)
                        }
                      />
                    ) : (
                      <span
                        className="size-7 shrink-0 rounded-editor-control border border-editor-border"
                        style={{ background: swatchBg }}
                      />
                    )}
                    <div className="min-w-0 flex-1 text-ui-control">
                      <div className="font-medium">{panelMessages.color}</div>
                      <div className="text-editor-text-muted">
                        {formatCategory(category)}
                      </div>
                    </div>
                    <InspectorIconButton
                      label={firstFill.visible ? "Hide fill" : "Show fill"}
                      onClick={() => actions.toggleVisibility(0)}
                    >
                      {firstFill.visible ? <Eye /> : <EyeOff />}
                    </InspectorIconButton>
                  </div>

                  <div className="flex rounded-editor-section bg-editor-control p-1">
                    <ToggleButton
                      active={category === "solid"}
                      onClick={fillActions.toSolid}
                    >
                      Solid
                    </ToggleButton>
                    <ToggleButton
                      active={category === "gradient"}
                      onClick={fillActions.toGradient}
                    >
                      Gradient
                    </ToggleButton>
                  </div>

                  {category === "gradient" && (
                    <GradientEditorRoot
                      fill={firstFill}
                      onUpdate={(fill) => actions.update(0, fill)}
                    >
                      {({
                        actions: gradientActions,
                        activeStopIndex,
                        stops,
                        subtype,
                        subtypes,
                      }) => (
                        <div className="space-y-3 rounded-editor-section border border-editor-border bg-editor-surface p-3">
                          <div className="flex gap-2">
                            <Select
                              onValueChange={(value) =>
                                gradientActions.setSubtype(
                                  value as typeof subtype
                                )
                              }
                              value={subtype}
                            >
                              <SelectTrigger
                                className="min-w-0 flex-1"
                                size="sm"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {subtypes.map((option) => (
                                  <SelectItem
                                    key={option.value}
                                    value={option.value}
                                  >
                                    {option.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              onClick={gradientActions.addStop}
                              size="sm"
                              type="button"
                              variant="ghost"
                            >
                              Stop
                            </Button>
                          </div>
                          <GradientEditorBar className="relative h-8 rounded-editor-control border border-editor-border">
                            {({ actions: barActions }) => (
                              <>
                                {stops.map((stop, index) => (
                                  <button
                                    aria-label={`Gradient stop ${index + 1}`}
                                    className={cn(
                                      "absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border shadow",
                                      activeStopIndex === index
                                        ? "border-foreground"
                                        : "border-background"
                                    )}
                                    key={index}
                                    onClick={() =>
                                      gradientActions.selectStop(index)
                                    }
                                    onPointerDown={(event) =>
                                      barActions.stopPointerDown(index, event)
                                    }
                                    style={{
                                      backgroundColor: cssColor(stop.color),
                                      left: `${stop.position * 100}%`,
                                    }}
                                    type="button"
                                  />
                                ))}
                              </>
                            )}
                          </GradientEditorBar>
                          <GradientEditorStop index={activeStopIndex}>
                            {({ actions: stopActions, canRemove, stop }) =>
                              stop ? (
                                <div className="grid grid-cols-[2rem_1fr_1fr_auto] items-center gap-2">
                                  <ColorSwatchInput
                                    color={stop.color}
                                    label="Gradient stop color"
                                    onUpdate={gradientActions.updateActiveColor}
                                  />
                                  <Input
                                    className="tabular-nums"
                                    defaultValue={Math.round(
                                      stop.position * 100
                                    )}
                                    key={`position-${activeStopIndex}-${stop.position}`}
                                    max={100}
                                    min={0}
                                    onBlur={(event) =>
                                      stopActions.updatePosition(
                                        Number(event.target.value)
                                      )
                                    }
                                    type="number"
                                  />
                                  <Input
                                    className="tabular-nums"
                                    defaultValue={Math.round(
                                      stop.color.a * 100
                                    )}
                                    key={`opacity-${activeStopIndex}-${stop.color.a}`}
                                    max={100}
                                    min={0}
                                    onBlur={(event) =>
                                      stopActions.updateOpacity(
                                        Number(event.target.value)
                                      )
                                    }
                                    type="number"
                                  />
                                  <InspectorIconButton
                                    destructive
                                    disabled={!canRemove}
                                    label="Remove gradient stop"
                                    onClick={stopActions.remove}
                                  >
                                    <X />
                                  </InspectorIconButton>
                                </div>
                              ) : null
                            }
                          </GradientEditorStop>
                        </div>
                      )}
                    </GradientEditorRoot>
                  )}
                </div>
              </InspectorDisclosure>
            )}
          </FillPickerRoot>
        )
      }}
    </PropertyListRoot>
  )
}
