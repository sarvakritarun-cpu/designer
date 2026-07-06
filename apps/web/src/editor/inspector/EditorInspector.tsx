import { useEffect, useRef, useState } from "react"
import {
  BringToFront,
  Copy,
  MoreVertical,
  Redo2,
  SendToBack,
  Trash2,
  Undo2,
} from "lucide-react"

import {
  AppearanceControlsRoot,
  useEditorCommands,
  useSelectionState,
} from "@workspace/open-pencil-react"
import { Accordion } from "@workspace/ui/components/accordion"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Input } from "@workspace/ui/components/input"
import { ScrollArea } from "@workspace/ui/components/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"

import { InspectorIconButton } from "./InspectorIconButton"
import { AppearanceSection } from "./sections/AppearanceSection"
import { ExportSection } from "./sections/ExportSection"
import { FillSection } from "./sections/FillSection"
import { StrokeSection } from "./sections/StrokeSection"
import { TransformSection } from "./sections/TransformSection"
import { TypographySection } from "./sections/TypographySection"
import { VariablesPanelContent } from "./sections/VariablesSection"

function EditableDocumentTitle({
  onCommit,
  value,
}: {
  onCommit: (value: string) => void
  value: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  function commit() {
    const nextTitle = draft.trim()
    if (nextTitle) {
      onCommit(nextTitle)
      setDraft(nextTitle)
    } else {
      setDraft(value)
    }
    setEditing(false)
  }

  function cancel() {
    setDraft(value)
    setEditing(false)
  }

  if (editing) {
    return (
      <Input
        aria-label="File name"
        className="h-7 rounded-lg bg-muted px-2 text-[13px] font-medium"
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault()
            commit()
          }
          if (event.key === "Escape") {
            event.preventDefault()
            cancel()
          }
        }}
        ref={inputRef}
        value={draft}
      />
    )
  }

  return (
    <Button
      aria-label="Edit file name"
      className="h-auto min-w-0 justify-start rounded-md bg-transparent px-0 py-0 text-left text-[13px] font-medium text-foreground hover:bg-transparent"
      onDoubleClick={() => {
        setDraft(value)
        setEditing(true)
      }}
      type="button"
      variant="ghost"
    >
      <span className="truncate">{value}</span>
    </Button>
  )
}

export function EditorInspector({
  documentTitle,
  onDocumentTitleCommit,
}: {
  documentTitle: string
  onDocumentTitleCommit: (value: string) => void
}) {
  const selection = useSelectionState()
  const { getCommand, runCommand } = useEditorCommands()
  const [variablesOpen, setVariablesOpen] = useState(false)
  const duplicateCommand = getCommand("selection.duplicate")
  const deleteCommand = getCommand("selection.delete")
  const frontCommand = getCommand("selection.bringToFront")
  const backCommand = getCommand("selection.sendToBack")
  const undoCommand = getCommand("edit.undo")
  const redoCommand = getCommand("edit.redo")

  if (selection.selectedCount === 0) {
    return null
  }

  return (
    <AppearanceControlsRoot>
      {({
        actions: appearanceActions,
        cornerRadiusValue,
        hasCornerRadius,
        opacityPercent,
        visibilityState,
      }) => (
        <aside
          className="property-panel-light fixed top-20 left-4 z-20 flex max-h-[calc(100vh-6rem)] w-[18.5rem] flex-col overflow-hidden rounded-[1.75rem] bg-background/95 text-foreground shadow-xl shadow-black/10 backdrop-blur-xl"
          data-testid="editor-inspector"
        >
          <div className="flex h-12 items-center gap-3 px-5">
            <div className="min-w-0 flex-1">
              <EditableDocumentTitle
                onCommit={onDocumentTitleCommit}
                value={documentTitle}
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Property panel menu"
                render={
                  <Button
                    className="text-foreground"
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  />
                }
              >
                <MoreVertical className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="property-panel-light w-44"
              >
                <DropdownMenuItem onClick={() => setVariablesOpen(true)}>
                  Variables
                </DropdownMenuItem>
                <DropdownMenuItem onClick={appearanceActions.toggleVisibility}>
                  {visibilityState === "hidden"
                    ? "Show selection"
                    : "Hide selection"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={!deleteCommand.enabled}
                  onClick={() => runCommand("selection.delete")}
                  variant="destructive"
                >
                  Delete selection
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <ScrollArea className="min-h-0 flex-1">
            <Accordion
              className="gap-2 border-0 px-3 py-2"
              defaultValue={["transform"]}
              multiple
            >
              <TransformSection />
              <AppearanceSection
                actions={appearanceActions}
                cornerRadiusValue={cornerRadiusValue}
                hasCornerRadius={hasCornerRadius}
                opacityPercent={opacityPercent}
              />
              <TypographySection />
              <FillSection />
              <StrokeSection />
              <ExportSection />
            </Accordion>
          </ScrollArea>

          <div className="px-5 pt-2 pb-5">
            <p className="mb-2 text-[13px] font-medium text-foreground">
              Actions
            </p>
            <div className="flex items-center justify-between gap-2">
              <InspectorIconButton
                className="bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                disabled={!undoCommand.enabled}
                label="Undo"
                onClick={() => runCommand("edit.undo")}
                size="icon"
              >
                <Undo2 />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                disabled={!redoCommand.enabled}
                label="Redo"
                onClick={() => runCommand("edit.redo")}
                size="icon"
              >
                <Redo2 />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                disabled={!duplicateCommand.enabled}
                label="Duplicate"
                onClick={() => runCommand("selection.duplicate")}
                size="icon"
              >
                <Copy />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                disabled={!frontCommand.enabled}
                label="Bring to front"
                onClick={() => runCommand("selection.bringToFront")}
                size="icon"
              >
                <BringToFront />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                disabled={!backCommand.enabled}
                label="Send to back"
                onClick={() => runCommand("selection.sendToBack")}
                size="icon"
              >
                <SendToBack />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-muted text-muted-foreground hover:bg-destructive/10"
                destructive
                disabled={!deleteCommand.enabled}
                label="Delete"
                onClick={() => runCommand("selection.delete")}
                size="icon"
              >
                <Trash2 />
              </InspectorIconButton>
            </div>
          </div>
          <Sheet open={variablesOpen} onOpenChange={setVariablesOpen}>
            <SheetContent
              className="property-panel-light w-[24rem] max-w-[calc(100vw-2rem)] sm:max-w-md"
              side="right"
            >
              <SheetHeader>
                <SheetTitle>Variables</SheetTitle>
                <SheetDescription>
                  Manage reusable color and number bindings for the selection.
                </SheetDescription>
              </SheetHeader>
              <ScrollArea className="min-h-0 flex-1 px-6 pb-6">
                <VariablesPanelContent />
              </ScrollArea>
            </SheetContent>
          </Sheet>
        </aside>
      )}
    </AppearanceControlsRoot>
  )
}
