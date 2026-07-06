import { ChevronDown } from "lucide-react"

import {
  FontPickerRoot,
  MIXED,
  TypographyControlsRoot,
  usePanelMessages,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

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
                  <div className="space-y-1">
                    <Button
                      className="flex h-8 w-full justify-between rounded-lg bg-background px-2 text-left text-xs"
                      onClick={fontActions.toggle}
                      type="button"
                      variant="outline"
                    >
                      <span className="truncate">
                        {fontFamily === MIXED
                          ? "Mixed"
                          : value || "Choose font"}
                      </span>
                      <ChevronDown className="size-3" />
                    </Button>
                    {open && (
                      <div className="space-y-1 rounded-xl border border-border p-1">
                        <Input
                          className="h-8 w-full rounded-lg bg-background px-2 text-xs"
                          onChange={(event) =>
                            fontActions.setSearchTerm(event.target.value)
                          }
                          placeholder="Search fonts"
                          value={searchTerm}
                        />
                        <div className="max-h-40 overflow-auto">
                          {loading ? (
                            <div className="p-2 text-xs text-muted-foreground">
                              Loading fonts...
                            </div>
                          ) : filtered.length ? (
                            filtered.map((option) => (
                              <Button
                                className="block h-8 w-full truncate rounded-lg px-2 text-left text-xs"
                                key={option.family}
                                onClick={() =>
                                  fontActions.select(option.family)
                                }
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
                            <div className="p-2 text-xs text-muted-foreground">
                              No fonts found
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </FontPickerRoot>
              <InspectorNumberField
                label={panelMessages.fontSize}
                min={1}
                onCommit={(value) =>
                  actions.updateProp("fontSize", value, "Update font size")
                }
                value={fontSize}
              />
              <InspectorNumberField
                label={panelMessages.fontWeight}
                min={100}
                onCommit={(value) => actions.setWeight(value)}
                step={100}
                value={fontWeight}
              />
              <div className="flex gap-1 rounded-xl bg-muted p-1">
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
