import { Download, LoaderCircle, X } from "lucide-react"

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
        {({
          activeName,
          activeSettings,
          addSetting,
          exportActive,
          exportError,
          formats,
          isExporting,
          mixed,
        }) => (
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
              <div className="rounded-lg border border-dashed border-border p-2 text-xs text-muted-foreground">
                Mixed export settings
              </div>
            )}

            {activeSettings.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                No export settings.
              </div>
            ) : (
              <div className="space-y-2">
                {activeSettings.map((setting, index) => (
                  <ExportSettingItem index={index} key={index}>
                    {({ actions, supportsScale }) => (
                      <div className="grid grid-cols-[1fr_4.5rem_auto] items-center gap-2 rounded-lg border border-border bg-background p-2">
                        <Select
                          onValueChange={(value) =>
                            actions.updateFormat(value as typeof setting.format)
                          }
                          value={setting.format}
                        >
                          <SelectTrigger
                            aria-label="Export format"
                            className="w-full uppercase"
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
                          className="tabular-nums"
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

            {activeSettings.length > 0 && (
              <Button
                className="w-full"
                disabled={isExporting}
                onClick={() => void exportActive()}
                type="button"
              >
                {isExporting ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <Download />
                )}
                {isExporting ? "Exporting…" : `Export ${activeName}`}
              </Button>
            )}

            {exportError && (
              <p className="text-xs text-destructive" role="alert">
                {exportError}
              </p>
            )}
          </div>
        )}
      </ExportRoot>
    </div>
  )
}
