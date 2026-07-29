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
import { useInspectorFocus } from "./useInspectorFocus"
import { AppearanceSection } from "./sections/AppearanceSection"
import { AlignmentSection } from "./sections/AlignmentSection"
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
        className="h-7 text-ui-title font-medium"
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
      className="h-7 max-w-full min-w-0 justify-start bg-transparent px-2 text-left text-ui-title font-medium text-editor-text hover:bg-editor-control-hover"
      onClick={() => {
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
  density = "default",
  documentTitle,
  mode = "fullscreen",
  onDocumentTitleCommit,
}: {
  density?: "compact" | "default"
  documentTitle: string
  mode?: "embedded" | "fullscreen"
  onDocumentTitleCommit: (value: string) => void
}) {
  const selection = useSelectionState()
  const inspectorFocus = useInspectorFocus(selection)
  const { getCommand, runCommand } = useEditorCommands()
  const [variablesOpen, setVariablesOpen] = useState(false)
  const duplicateCommand = getCommand("selection.duplicate")
  const deleteCommand = getCommand("selection.delete")
  const frontCommand = getCommand("selection.bringToFront")
  const backCommand = getCommand("selection.sendToBack")
  const undoCommand = getCommand("edit.undo")
  const redoCommand = getCommand("edit.redo")
  const compactEmbedded = mode === "embedded" && density === "compact"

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
          className={
            compactEmbedded
              ? "absolute top-14 left-2 z-20 flex w-[18.5rem] [zoom:0.58] flex-col overflow-hidden rounded-editor-panel border border-editor-border bg-editor-panel/96 text-editor-text shadow-editor-panel backdrop-blur-xl"
              : "fixed top-20 left-4 z-20 flex max-h-[calc(100dvh-6rem)] w-[18.5rem] flex-col overflow-hidden rounded-editor-panel border border-editor-border bg-editor-panel/96 text-editor-text shadow-editor-panel backdrop-blur-xl"
          }
          data-testid="editor-inspector"
          style={
            compactEmbedded
              ? { maxHeight: "calc((100% - 4rem) / 0.58)" }
              : undefined
          }
        >
          <div className="flex h-12 shrink-0 items-center gap-3 border-b border-editor-border px-4">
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
              <DropdownMenuContent align="end" className="w-44">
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

          <div
            className="min-h-0 [scrollbar-width:thin] [scrollbar-color:var(--editor-border)_transparent] overflow-y-auto overscroll-contain [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-editor-border [&::-webkit-scrollbar-track]:bg-transparent"
            data-testid="inspector-properties-scroll"
          >
            <Accordion
              className="gap-2 border-0 px-3 pt-2 pb-3"
              multiple
              onValueChange={inspectorFocus.onOpenSectionsChange}
              value={inspectorFocus.openSections}
            >
              <TransformSection />
              <AlignmentSection />
              <AppearanceSection
                actions={appearanceActions}
                cornerRadiusValue={cornerRadiusValue}
                hasCornerRadius={hasCornerRadius}
                opacityPercent={opacityPercent}
              />
              <TypographySection />
              <FillSection popupScale={compactEmbedded ? 0.58 : 1} />
              <StrokeSection />
              <ExportSection />
            </Accordion>
          </div>

          <div className="z-10 shrink-0 border-t border-editor-border bg-editor-panel/98 px-3 py-2.5 backdrop-blur-xl">
            <div
              aria-label="Selection actions"
              className="flex items-center justify-between gap-2"
              role="toolbar"
            >
              <InspectorIconButton
                className="bg-editor-control"
                disabled={!undoCommand.enabled}
                label="Undo"
                onClick={() => runCommand("edit.undo")}
                size="icon"
              >
                <Undo2 />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-editor-control"
                disabled={!redoCommand.enabled}
                label="Redo"
                onClick={() => runCommand("edit.redo")}
                size="icon"
              >
                <Redo2 />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-editor-control"
                disabled={!duplicateCommand.enabled}
                label="Duplicate"
                onClick={() => runCommand("selection.duplicate")}
                size="icon"
              >
                <Copy />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-editor-control"
                disabled={!frontCommand.enabled}
                label="Bring to front"
                onClick={() => runCommand("selection.bringToFront")}
                size="icon"
              >
                <BringToFront />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-editor-control"
                disabled={!backCommand.enabled}
                label="Send to back"
                onClick={() => runCommand("selection.sendToBack")}
                size="icon"
              >
                <SendToBack />
              </InspectorIconButton>
              <InspectorIconButton
                className="bg-destructive/10 hover:bg-destructive/20"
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
              className="w-[24rem] max-w-[calc(100vw-2rem)] sm:max-w-md"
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
