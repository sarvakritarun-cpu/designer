"use client"

import { useEffect, useMemo, useState } from "react"
import { useAui } from "@assistant-ui/react"
import {
  DESIGNER_MODEL_CATALOG,
  type DesignerModelId,
} from "@workspace/agent-contracts"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { Check, ChevronDown, Search } from "lucide-react"
import { Command } from "cmdk"

const SELECTABLE_DESIGNER_MODELS = DESIGNER_MODEL_CATALOG.filter(
  (model) => model.isSelectable
)

export function DesignerModelSelector({
  disabled,
  onValueChange,
  value,
}: {
  disabled: boolean
  onValueChange: (modelId: DesignerModelId) => void
  value: DesignerModelId
}) {
  const aui = useAui()
  const [open, setOpen] = useState(false)
  const selectedModel = useMemo(
    () => SELECTABLE_DESIGNER_MODELS.find((model) => model.id === value),
    [value]
  )

  useEffect(
    () =>
      aui.modelContext().register({
        getModelContext: () => ({ config: { modelName: value } }),
      }),
    [aui, value]
  )

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Choose AI model"
        className="flex h-7 max-w-36 items-center gap-1.5 rounded-full px-2 text-ui-meta text-editor-text-muted transition-colors hover:bg-editor-control-active hover:text-editor-text disabled:cursor-not-allowed disabled:opacity-35"
        disabled={disabled}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            setOpen(true)
          }
        }}
        role="combobox"
      >
        <span className="truncate font-medium">
          {selectedModel?.role ?? "Select model"}
        </span>
        <ChevronDown className="size-3 shrink-0 opacity-60" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-72 gap-0 overflow-hidden p-0"
        side="top"
        sideOffset={8}
      >
        <Command className="flex min-h-0 flex-col bg-transparent">
          <div className="flex h-10 items-center gap-2 border-b border-editor-border px-3">
            <Search className="size-3.5 text-editor-text-muted" />
            <Command.Input
              aria-label="Search models"
              className="h-full min-w-0 flex-1 bg-transparent text-ui-control text-editor-text outline-none placeholder:text-editor-text-muted"
              placeholder="Search models…"
            />
          </div>
          <Command.List className="max-h-64 overflow-y-auto p-1.5">
            <Command.Empty className="text-ui-small p-4 text-center text-editor-text-muted">
              No model found.
            </Command.Empty>
            <Command.Group heading="Vercel Free Tier">
              {SELECTABLE_DESIGNER_MODELS.map((model) => (
                <Command.Item
                  className="relative flex cursor-default items-start gap-2 rounded-editor-control px-2.5 py-2 text-left outline-none data-[selected=true]:bg-editor-control-active"
                  key={model.id}
                  keywords={[model.name, model.role]}
                  onSelect={() => {
                    onValueChange(model.id)
                    setOpen(false)
                  }}
                  value={model.id}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-1.5 text-ui-control font-medium text-editor-text">
                      {model.role}
                      <span className="truncate text-ui-meta font-normal text-editor-text-muted">
                        {model.name}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-ui-meta text-editor-text-muted">
                      {model.description}
                    </span>
                  </span>
                  {model.id === value ? (
                    <Check className="mt-0.5 size-3.5 shrink-0 text-editor-text" />
                  ) : null}
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
