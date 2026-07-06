import { X } from "lucide-react"

import { ExportRoot, ExportSettingItem } from "@workspace/open-pencil-react"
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
                        <Select
                          onValueChange={(value) =>
                            actions.updateFormat(value as typeof setting.format)
                          }
                          value={setting.format}
                        >
                          <SelectTrigger
                            aria-label="Export format"
                            className="h-8 w-full rounded-lg bg-background px-2 text-xs uppercase"
                            size="sm"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {formats.map((format) => (
                              <SelectItem key={format} value={format}>
                                {format}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          aria-label="Export scale"
                          className="h-8 rounded-lg bg-background px-2 text-xs tabular-nums"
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
