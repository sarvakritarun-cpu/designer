import { useRef, useState, type DragEvent, type FocusEvent } from "react"
import {
  Eye,
  EyeOff,
  FlipHorizontal2,
  GripVertical,
  Plus,
  Trash2,
  X,
} from "lucide-react"

import {
  DEFAULT_GRADIENT_TRANSFORMS,
  GradientEditorBar,
  GradientEditorRoot,
  GradientEditorStop,
  PropertyListRoot,
  usePanelMessages,
  type GradientSubtype,
  type PropertyListActions,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"
import type { Fill } from "@open-pencil/core/scene-graph"

import { cssColor, solidFill } from "../../utils/color"
import { InspectorAddButton } from "../InspectorAddButton"
import { ColorSwatchInput } from "../ColorSwatchInput"
import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorIconButton } from "../InspectorIconButton"
import { InspectorNumberField } from "../InspectorNumberField"

type EditableFillType = "SOLID" | GradientSubtype

const FILL_TYPES: Array<{ label: string; value: EditableFillType }> = [
  { label: "Solid", value: "SOLID" },
  { label: "Linear", value: "GRADIENT_LINEAR" },
  { label: "Radial", value: "GRADIENT_RADIAL" },
  { label: "Angular", value: "GRADIENT_ANGULAR" },
  { label: "Diamond", value: "GRADIENT_DIAMOND" },
]

const CHECKERBOARD = {
  backgroundColor: "#fff",
  backgroundImage:
    "linear-gradient(45deg, #d6d6d6 25%, transparent 25%), linear-gradient(-45deg, #d6d6d6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d6d6d6 75%), linear-gradient(-45deg, transparent 75%, #d6d6d6 75%)",
  backgroundPosition: "0 0, 0 4px, 4px -4px, -4px 0px",
  backgroundSize: "8px 8px",
}

function isGradientFill(fill: Fill) {
  return fill.type.startsWith("GRADIENT")
}

function isEditableFill(fill: Fill): fill is Fill & { type: EditableFillType } {
  return fill.type === "SOLID" || isGradientFill(fill)
}

function gradientStops(fill: Fill) {
  if (fill.gradientStops && fill.gradientStops.length >= 2) {
    return fill.gradientStops
  }
  return [
    { color: { ...fill.color }, position: 0 },
    { color: { ...fill.color, a: 0 }, position: 1 },
  ]
}

function setFillType(fill: Fill, type: EditableFillType): Fill {
  if (type === "SOLID") {
    return { ...fill, type }
  }
  return {
    ...fill,
    gradientStops: gradientStops(fill),
    gradientTransform: DEFAULT_GRADIENT_TRANSFORMS[type],
    type,
    visible: true,
  }
}

function fillSwatch(fill: Fill) {
  if (fill.type === "SOLID") {
    return cssColor(fill.color)
  }
  if (fill.gradientStops?.length) {
    const stops = fill.gradientStops
      .slice()
      .sort((left, right) => left.position - right.position)
      .map(
        (stop) => `${cssColor(stop.color)} ${Math.round(stop.position * 100)}%`
      )
      .join(", ")
    return `linear-gradient(90deg, ${stops})`
  }
  if (fill.type === "IMAGE") {
    return "linear-gradient(135deg, #d4d4d8, #71717a)"
  }
  return "transparent"
}

function fillTypeLabel(fill: Fill) {
  const option = FILL_TYPES.find((candidate) => candidate.value === fill.type)
  return option?.label ?? fill.type.toLowerCase().replaceAll("_", " ")
}

function commitInput(
  event: FocusEvent<HTMLInputElement>,
  callback: (value: number) => void
) {
  const value = Number(event.currentTarget.value)
  if (Number.isFinite(value)) {
    callback(value)
  }
}

function GradientFillPopover({
  actions,
  fill,
  index,
}: {
  actions: PropertyListActions
  fill: Fill
  index: number
}) {
  const [open, setOpen] = useState(false)

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger
        render={
          <button
            aria-label={`Edit ${fillTypeLabel(fill)} fill`}
            className="relative grid size-7 shrink-0 place-items-center overflow-hidden rounded-md border border-border outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25"
            style={CHECKERBOARD}
            type="button"
          />
        }
      >
        <span
          aria-hidden="true"
          className="absolute inset-0.5 rounded-[calc(var(--radius-md)-2px)]"
          style={{ background: fillSwatch(fill) }}
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label="Gradient editor"
        className="w-72 gap-3 p-3"
        initialFocus={false}
        side="right"
        sideOffset={8}
      >
        <GradientEditorRoot
          fill={fill}
          onCommit={(nextFill, previousFill, label) =>
            actions.commitPatch(index, nextFill, previousFill, label)
          }
          onPreview={(nextFill) => actions.previewPatch(index, nextFill)}
          onUpdate={(nextFill) => actions.update(index, nextFill)}
        >
          {({
            actions: gradientActions,
            activeStopIndex,
            stops,
            subtype,
            subtypes,
          }) => (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Select
                  onValueChange={(value) =>
                    gradientActions.setSubtype(value as GradientSubtype)
                  }
                  value={subtype}
                >
                  <SelectTrigger
                    aria-label="Gradient type"
                    className="min-w-0 flex-1"
                    size="sm"
                  >
                    <SelectValue>
                      {subtypes.find((option) => option.value === subtype)
                        ?.label ?? "Gradient"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent align="start">
                    {subtypes.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Tooltip withProvider={false}>
                  <TooltipTrigger
                    render={
                      <Button
                        aria-label="Reverse gradient"
                        onClick={gradientActions.reverseStops}
                        size="icon-sm"
                        type="button"
                        variant="secondary"
                      >
                        <FlipHorizontal2 />
                      </Button>
                    }
                  />
                  <TooltipContent>Reverse gradient</TooltipContent>
                </Tooltip>
                <Tooltip withProvider={false}>
                  <TooltipTrigger
                    render={
                      <Button
                        aria-label="Add gradient stop"
                        onClick={gradientActions.addStop}
                        size="icon-sm"
                        type="button"
                        variant="secondary"
                      >
                        <Plus />
                      </Button>
                    }
                  />
                  <TooltipContent>Add gradient stop</TooltipContent>
                </Tooltip>
              </div>

              <div className="pt-2 pb-1">
                <GradientEditorBar className="relative h-8 rounded-md border border-border">
                  {({ actions: barActions, removalPending }) => (
                    <>
                      {stops.map((stop, stopIndex) => (
                        <button
                          aria-label={`Gradient stop ${stopIndex + 1}`}
                          aria-pressed={activeStopIndex === stopIndex}
                          className={cn(
                            "absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-sm transition-[opacity,transform,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            activeStopIndex === stopIndex
                              ? "z-10 scale-110 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]"
                              : "border-white shadow-[0_0_0_1px_rgba(0,0,0,0.25)]",
                            removalPending &&
                              activeStopIndex === stopIndex &&
                              "opacity-35"
                          )}
                          key={`${stopIndex}-${stop.position}`}
                          onClick={() => gradientActions.selectStop(stopIndex)}
                          onKeyDown={(event) => {
                            const amount = event.shiftKey ? 0.1 : 0.01
                            if (event.key === "ArrowLeft") {
                              event.preventDefault()
                              event.stopPropagation()
                              gradientActions.nudgeStop(stopIndex, -amount)
                            } else if (event.key === "ArrowRight") {
                              event.preventDefault()
                              event.stopPropagation()
                              gradientActions.nudgeStop(stopIndex, amount)
                            } else if (event.key === "Home") {
                              event.preventDefault()
                              event.stopPropagation()
                              gradientActions.updateStopPosition(stopIndex, 0)
                            } else if (event.key === "End") {
                              event.preventDefault()
                              event.stopPropagation()
                              gradientActions.updateStopPosition(stopIndex, 100)
                            } else if (
                              (event.key === "Delete" ||
                                event.key === "Backspace") &&
                              stops.length > 2
                            ) {
                              event.preventDefault()
                              event.stopPropagation()
                              gradientActions.removeStop(stopIndex)
                            }
                          }}
                          onPointerDown={(event) =>
                            barActions.stopPointerDown(stopIndex, event)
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
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Click the track to add. Drag away to remove.
                </p>
              </div>

              <GradientEditorStop index={activeStopIndex}>
                {({ actions: stopActions, canRemove, stop }) =>
                  stop ? (
                    <div className="grid grid-cols-[2rem_1fr_1fr_auto] items-end gap-2">
                      <div className="pb-0.5">
                        <ColorSwatchInput
                          color={stop.color}
                          label="Gradient stop color"
                          onCommit={(color, previous) =>
                            gradientActions.commitStopColor(
                              activeStopIndex,
                              color,
                              previous
                            )
                          }
                          onPreview={(color) =>
                            gradientActions.previewStopColor(
                              activeStopIndex,
                              color
                            )
                          }
                          onUpdate={gradientActions.updateActiveColor}
                        />
                      </div>
                      <label className="min-w-0 space-y-1">
                        <span className="block text-xs text-muted-foreground">
                          Position
                        </span>
                        <Input
                          aria-label="Gradient stop position"
                          className="h-7 min-w-0 px-2 tabular-nums"
                          defaultValue={Math.round(stop.position * 100)}
                          key={`position-${activeStopIndex}-${stop.position}`}
                          max={100}
                          min={0}
                          onBlur={(event) =>
                            commitInput(event, stopActions.updatePosition)
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.currentTarget.blur()
                            }
                          }}
                          type="number"
                        />
                      </label>
                      <label className="min-w-0 space-y-1">
                        <span className="block text-xs text-muted-foreground">
                          Opacity
                        </span>
                        <Input
                          aria-label="Gradient stop opacity"
                          className="h-7 min-w-0 px-2 tabular-nums"
                          defaultValue={Math.round(stop.color.a * 100)}
                          key={`opacity-${activeStopIndex}-${stop.color.a}`}
                          max={100}
                          min={0}
                          onBlur={(event) =>
                            commitInput(event, stopActions.updateOpacity)
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.currentTarget.blur()
                            }
                          }}
                          type="number"
                        />
                      </label>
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
      </PopoverContent>
    </Popover>
  )
}

function FillRow({
  actions,
  dragIndex,
  fill,
  index,
  onDragEnd,
  onDragStart,
  onDrop,
  onRemove,
  popupScale,
  total,
}: {
  actions: PropertyListActions
  dragIndex: number | null
  fill: Fill
  index: number
  onDragEnd: () => void
  onDragStart: (index: number, event: DragEvent<HTMLButtonElement>) => void
  onDrop: (index: number) => void
  onRemove: (index: number) => void
  popupScale: number
  total: number
}) {
  const editable = isEditableFill(fill)

  function onTypeChange(type: EditableFillType) {
    actions.update(index, setFillType(fill, type))
  }

  return (
    <div
      className={cn(
        "space-y-1 rounded-md py-1 transition-[background-color,opacity]",
        dragIndex === index && "opacity-45",
        dragIndex !== null && dragIndex !== index && "hover:bg-muted"
      )}
      data-testid={`fill-row-${index}`}
      onDragOver={(event) => {
        if (dragIndex !== null) {
          event.preventDefault()
        }
      }}
      onDrop={(event) => {
        event.preventDefault()
        onDrop(index)
      }}
    >
      <div
        className={cn(
          "grid items-center gap-1",
          total > 1
            ? "grid-cols-[0.75rem_1.75rem_minmax(4rem,1fr)_1.5rem]"
            : "grid-cols-[1.75rem_minmax(4rem,1fr)_1.5rem]"
        )}
      >
        {total > 1 && (
          <Tooltip withProvider={false}>
            <TooltipTrigger
              render={
                <button
                  aria-label={`Reorder fill ${index + 1}`}
                  className="grid size-4 cursor-grab place-items-center text-muted-foreground outline-none focus-visible:text-foreground active:cursor-grabbing"
                  draggable
                  onDragEnd={onDragEnd}
                  onDragStart={(event) => onDragStart(index, event)}
                  type="button"
                >
                  <GripVertical className="size-3.5" />
                </button>
              }
            />
            <TooltipContent>Drag to reorder fill</TooltipContent>
          </Tooltip>
        )}

        {fill.type === "SOLID" ? (
          <ColorSwatchInput
            color={fill.color}
            label={`Edit fill ${index + 1} color`}
            onCommit={(color, previous) =>
              actions.commitPatch(
                index,
                { color, visible: true } as Partial<Fill>,
                { color: previous, visible: fill.visible } as Partial<Fill>,
                "Update fill color"
              )
            }
            onPreview={(color) =>
              actions.previewPatch(index, {
                color,
                visible: true,
              } as Partial<Fill>)
            }
            onUpdate={(color) =>
              actions.patch(index, { color, visible: true } as Partial<Fill>)
            }
          />
        ) : isGradientFill(fill) ? (
          <GradientFillPopover actions={actions} fill={fill} index={index} />
        ) : (
          <span
            aria-label={`${fillTypeLabel(fill)} fill preview`}
            className="size-7 rounded-md border border-border"
            style={{ background: fillSwatch(fill) }}
          />
        )}

        {editable ? (
          <Select
            onValueChange={(value) => onTypeChange(value as EditableFillType)}
            value={fill.type}
          >
            <SelectTrigger
              aria-label={`Fill ${index + 1} type`}
              className="w-full min-w-0 gap-0.5 px-1 [&_svg]:size-3"
              size="sm"
            >
              <SelectValue>{fillTypeLabel(fill)}</SelectValue>
            </SelectTrigger>
            <SelectContent
              align="start"
              style={popupScale === 1 ? undefined : { zoom: popupScale }}
            >
              {FILL_TYPES.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span className="truncate px-2 text-xs text-muted-foreground capitalize">
            {fillTypeLabel(fill)}
          </span>
        )}

        <InspectorIconButton
          destructive
          label={`Remove fill ${index + 1}`}
          onClick={() => onRemove(index)}
        >
          <Trash2 />
        </InspectorIconButton>
      </div>

      <div
        className={cn(
          "grid items-center gap-1",
          total > 1
            ? "ml-[calc(0.75rem+0.25rem)] grid-cols-[minmax(0,1fr)_1.5rem]"
            : "grid-cols-[minmax(0,1fr)_1.5rem]"
        )}
      >
        <InspectorNumberField
          className="h-7 [&>div:first-child]:px-1"
          label={`Fill ${index + 1} opacity`}
          max={100}
          min={0}
          onChange={(value) =>
            actions.previewPatch(index, {
              opacity: value / 100,
            } as Partial<Fill>)
          }
          onCommit={(value, previous) =>
            actions.commitPatch(
              index,
              { opacity: value / 100 } as Partial<Fill>,
              { opacity: previous / 100 } as Partial<Fill>,
              "Update fill opacity"
            )
          }
          suffix="%"
          value={Math.round(fill.opacity * 100)}
        />
        <InspectorIconButton
          label={
            fill.visible ? `Hide fill ${index + 1}` : `Show fill ${index + 1}`
          }
          onClick={() => actions.toggleVisibility(index)}
        >
          {fill.visible ? <Eye /> : <EyeOff />}
        </InspectorIconButton>
      </div>
    </div>
  )
}

export function FillSection({ popupScale = 1 }: { popupScale?: number }) {
  const panelMessages = usePanelMessages()
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const fillIdentity = useRef<{ ids: string[]; ownerId: string | null }>({
    ids: [],
    ownerId: null,
  })
  const nextFillIdentity = useRef(0)

  function createFillIdentity() {
    nextFillIdentity.current += 1
    return `fill-${nextFillIdentity.current}`
  }

  return (
    <PropertyListRoot propKey="fills">
      {({ actions, activeNode, isMixed: mixed, items }) => {
        const fills = items as Fill[]
        const ownerId = activeNode?.id ?? null
        if (fillIdentity.current.ownerId !== ownerId) {
          fillIdentity.current = { ids: [], ownerId }
        }
        while (fillIdentity.current.ids.length < fills.length) {
          fillIdentity.current.ids.push(createFillIdentity())
        }
        if (fillIdentity.current.ids.length > fills.length) {
          fillIdentity.current.ids.length = fills.length
        }

        if (mixed) {
          return (
            <InspectorDisclosure
              kind="fill"
              testId="inspector-fill"
              title={panelMessages.fill}
            >
              <div className="space-y-2">
                <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                  The selected layers have different fills.
                </div>
                <Button
                  className="w-full justify-start gap-2"
                  onClick={() => actions.add(solidFill(0, 0, 0))}
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  <Plus className="size-3.5" />
                  Replace with solid fill
                </Button>
              </div>
            </InspectorDisclosure>
          )
        }

        return (
          <InspectorDisclosure
            kind="fill"
            testId="inspector-fill"
            title={panelMessages.fill}
          >
            <div className="space-y-1">
              {fills.map((fill, index) => (
                <FillRow
                  actions={actions}
                  dragIndex={dragIndex}
                  fill={fill}
                  index={index}
                  key={fillIdentity.current.ids[index]}
                  onDragEnd={() => setDragIndex(null)}
                  onDragStart={(nextIndex, event) => {
                    setDragIndex(nextIndex)
                    event.dataTransfer.effectAllowed = "move"
                    event.dataTransfer.setData("text/plain", String(nextIndex))
                  }}
                  onDrop={(targetIndex) => {
                    if (dragIndex !== null) {
                      const [movedIdentity] = fillIdentity.current.ids.splice(
                        dragIndex,
                        1
                      )
                      if (movedIdentity) {
                        fillIdentity.current.ids.splice(
                          targetIndex,
                          0,
                          movedIdentity
                        )
                      }
                      actions.reorder(dragIndex, targetIndex)
                    }
                    setDragIndex(null)
                  }}
                  onRemove={(removeIndex) => {
                    fillIdentity.current.ids.splice(removeIndex, 1)
                    actions.remove(removeIndex)
                  }}
                  popupScale={popupScale}
                  total={fills.length}
                />
              ))}

              <InspectorAddButton
                className="mt-2"
                label={fills.length ? "Add fill" : panelMessages.addFill}
                onClick={() => actions.add(solidFill(0, 0, 0))}
              />
            </div>
          </InspectorDisclosure>
        )
      }}
    </PropertyListRoot>
  )
}
