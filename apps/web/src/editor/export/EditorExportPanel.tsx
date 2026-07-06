import { X } from "lucide-react"

import { ExportRoot, ExportSettingItem } from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { InspectorIconButton } from "../inspector/InspectorIconButton"

export function EditorExportPanel({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn(!compact && "contents")}>
      <ExportRoot>
        {({ activeName, activeSettings, addSetting, formats, mixed }) => (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0 truncate text-muted-foreground">
                {activeName}
              </span>
              <Button
                onClick={addSetting}
                size="sm"
                type="button"
                variant="ghost"
              >
                Add
              </Button>
            </div>

            {mixed && (
              <div className="rounded-xl border border-dashed border-border p-2 text-xs text-muted-foreground">
                Mixed export settings
              </div>
            )}

            {activeSettings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                No export settings.
              </div>
            ) : (
              <div className="space-y-2">
                {activeSettings.map((setting, index) => (
                  <ExportSettingItem index={index} key={index}>
                    {({ actions, supportsScale }) => (
                      <div className="grid grid-cols-[1fr_4.5rem_auto] items-center gap-2 rounded-xl border border-border p-2">
                        <select
                          className="h-8 rounded-lg border border-border bg-background px-2 text-xs uppercase"
                          onChange={(event) =>
                            actions.updateFormat(
                              event.target.value as typeof setting.format
                            )
                          }
                          value={setting.format}
                        >
                          {formats.map((format) => (
                            <option key={format} value={format}>
                              {format}
                            </option>
                          ))}
                        </select>
                        <input
                          className="h-8 rounded-lg border border-border bg-background px-2 text-xs tabular-nums"
                          defaultValue={setting.scale}
                          disabled={!supportsScale}
                          min={0.01}
                          onBlur={(event) =>
                            actions.updateScale(Number(event.target.value))
                          }
                          step={0.25}
                          type="number"
                        />
                        <InspectorIconButton
                          destructive
                          label="Remove export setting"
                          onClick={actions.remove}
                        >
                          <X />
                        </InspectorIconButton>
                      </div>
                    )}
                  </ExportSettingItem>
                ))}
              </div>
            )}
          </div>
        )}
      </ExportRoot>
    </div>
  )
}
