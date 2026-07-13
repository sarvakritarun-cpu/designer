import { ChevronDown } from "lucide-react"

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

import { DEMO_FONT_FAMILIES } from "../../constants"
import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorNumberField } from "../InspectorNumberField"
import { ToggleButton } from "../ToggleButton"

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
                min={100}
                onChange={(value) => actions.previewProp("fontWeight", value)}
                onCommit={(value) =>
                  actions.commitProp("fontWeight", value, "Update font weight")
                }
                step={100}
                value={fontWeight}
              />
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
