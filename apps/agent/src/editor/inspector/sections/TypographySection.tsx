import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ChevronDown,
  type LucideIcon,
} from "lucide-react"

import {
  FontPickerRoot,
  MIXED,
  TypographyControlsRoot,
  usePanelMessages,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { ScrollArea } from "@workspace/ui/components/scroll-area"
import { Tooltip } from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"

import { DEMO_FONT_FAMILIES } from "../../constants"
import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorNumberField } from "../InspectorNumberField"
import { ToggleButton } from "../ToggleButton"

type HorizontalTextAlign = "CENTER" | "JUSTIFIED" | "LEFT" | "RIGHT"
type VerticalTextAlign = "BOTTOM" | "CENTER" | "TOP"

const HORIZONTAL_ALIGNMENT_OPTIONS: Array<{
  icon: LucideIcon
  label: string
  value: HorizontalTextAlign
}> = [
  { icon: AlignLeft, label: "Align text left", value: "LEFT" },
  { icon: AlignCenter, label: "Align text center", value: "CENTER" },
  { icon: AlignRight, label: "Align text right", value: "RIGHT" },
  { icon: AlignJustify, label: "Justify text", value: "JUSTIFIED" },
]

const VERTICAL_ALIGNMENT_OPTIONS: Array<{
  icon: LucideIcon
  label: string
  value: VerticalTextAlign
}> = [
  {
    icon: AlignVerticalJustifyStart,
    label: "Align text to top",
    value: "TOP",
  },
  {
    icon: AlignVerticalJustifyCenter,
    label: "Align text to middle",
    value: "CENTER",
  },
  {
    icon: AlignVerticalJustifyEnd,
    label: "Align text to bottom",
    value: "BOTTOM",
  },
]

function TextAlignmentButton({
  active,
  icon: Icon,
  label,
  onClick,
  testId,
}: {
  active: boolean
  icon: LucideIcon
  label: string
  onClick: () => void
  testId: string
}) {
  return (
    <Tooltip content={label}>
      <Button
        aria-label={label}
        aria-pressed={active}
        className={cn(
          "rounded-editor-control",
          active &&
            "border-editor-border/50 bg-editor-control-active text-editor-text shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:bg-editor-control-active"
        )}
        data-testid={testId}
        onClick={onClick}
        size="icon-xs"
        type="button"
        variant="ghost"
      >
        <Icon className="size-4" />
      </Button>
    </Tooltip>
  )
}

export function TypographySection() {
  const panelMessages = usePanelMessages()

  return (
    <TypographyControlsRoot>
      {({
        actions,
        active,
        activeFormatting,
        fontFamily,
        fontSize,
        fontWeight,
        textAlignHorizontal,
        textAlignVertical,
      }) => {
        const familyValue = typeof fontFamily === "string" ? fontFamily : ""

        return active ? (
          <InspectorDisclosure
            kind="typography"
            testId="inspector-typography"
            title={panelMessages.typography}
          >
            <div className="space-y-2">
              <FontPickerRoot
                listFamilies={() => Promise.resolve(DEMO_FONT_FAMILIES)}
                onSelect={actions.setFamily}
                value={familyValue}
              >
                {({
                  actions: fontActions,
                  filtered,
                  loading,
                  open,
                  searchTerm,
                  value,
                }) => (
                  <Popover
                    onOpenChange={(nextOpen) => fontActions.setOpen(nextOpen)}
                    open={open}
                  >
                    <PopoverTrigger
                      render={
                        <Button
                          className="flex w-full justify-between text-left"
                          type="button"
                          variant="outline"
                        />
                      }
                    >
                      <span className="truncate">
                        {fontFamily === MIXED
                          ? "Mixed"
                          : value || "Choose font"}
                      </span>
                      <ChevronDown className="size-3" />
                    </PopoverTrigger>
                    <PopoverContent
                      align="start"
                      className="w-(--anchor-width) min-w-52 gap-1 p-1"
                      initialFocus={false}
                    >
                      <Input
                        className="w-full"
                        onChange={(event) =>
                          fontActions.setSearchTerm(event.target.value)
                        }
                        placeholder="Search fonts"
                        value={searchTerm}
                      />
                      <ScrollArea
                        className="h-48"
                        scrollbarClassName="data-vertical:w-1.5 data-vertical:border-l-0"
                      >
                        {loading ? (
                          <div className="p-2 text-ui-control text-editor-text-muted">
                            Loading fonts...
                          </div>
                        ) : filtered.length ? (
                          filtered.map((option) => (
                            <Button
                              className="block w-full truncate text-left"
                              key={option.family}
                              onClick={() => fontActions.select(option.family)}
                              style={{
                                fontFamily: `'${option.family}', sans-serif`,
                              }}
                              type="button"
                              variant="ghost"
                            >
                              {option.family}
                            </Button>
                          ))
                        ) : (
                          <div className="p-2 text-ui-control text-editor-text-muted">
                            No fonts found
                          </div>
                        )}
                      </ScrollArea>
                    </PopoverContent>
                  </Popover>
                )}
              </FontPickerRoot>
              <InspectorNumberField
                label={panelMessages.fontSize}
                min={1}
                onChange={(value) => actions.previewProp("fontSize", value)}
                onCommit={(value) =>
                  actions.commitProp("fontSize", value, "Update font size")
                }
                value={fontSize}
              />
              <InspectorNumberField
                label={panelMessages.fontWeight}
                max={800}
                min={400}
                onChange={(value) => actions.previewProp("fontWeight", value)}
                onCommit={(value) =>
                  actions.commitProp("fontWeight", value, "Update font weight")
                }
                step={100}
                value={fontWeight}
              />
              <div className="space-y-1.5">
                <p className="text-ui-meta font-medium text-editor-text-muted">
                  Text alignment
                </p>
                <div
                  className="flex items-center gap-1.5 rounded-editor-section bg-editor-control p-1"
                  data-testid="text-alignment-controls"
                >
                  <div
                    aria-label="Horizontal text alignment"
                    className="flex min-w-0 flex-1 items-center gap-0.5"
                    role="group"
                  >
                    {HORIZONTAL_ALIGNMENT_OPTIONS.map(
                      ({ icon, label, value }) => (
                        <TextAlignmentButton
                          active={textAlignHorizontal === value}
                          icon={icon}
                          key={value}
                          label={label}
                          onClick={() => actions.align(value)}
                          testId={`text-align-horizontal-${value.toLowerCase()}`}
                        />
                      )
                    )}
                    {textAlignHorizontal === MIXED && (
                      <span className="sr-only">
                        Mixed horizontal text alignment
                      </span>
                    )}
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-5 w-px shrink-0 bg-editor-border"
                  />
                  <div
                    aria-label="Vertical text alignment"
                    className="flex min-w-0 items-center gap-0.5"
                    role="group"
                  >
                    {VERTICAL_ALIGNMENT_OPTIONS.map(
                      ({ icon, label, value }) => (
                        <TextAlignmentButton
                          active={textAlignVertical === value}
                          icon={icon}
                          key={value}
                          label={label}
                          onClick={() => actions.alignVertical(value)}
                          testId={`text-align-vertical-${value.toLowerCase()}`}
                        />
                      )
                    )}
                    {textAlignVertical === MIXED && (
                      <span className="sr-only">
                        Mixed vertical text alignment
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-1 rounded-editor-section bg-editor-control p-1">
                <ToggleButton
                  active={activeFormatting.bold === true}
                  onClick={actions.toggleBold}
                >
                  B
                </ToggleButton>
                <ToggleButton
                  active={activeFormatting.italic === true}
                  onClick={actions.toggleItalic}
                >
                  I
                </ToggleButton>
                <ToggleButton
                  active={activeFormatting.underline === true}
                  onClick={() => actions.toggleDecoration("UNDERLINE")}
                >
                  U
                </ToggleButton>
              </div>
            </div>
          </InspectorDisclosure>
        ) : null
      }}
    </TypographyControlsRoot>
  )
}
