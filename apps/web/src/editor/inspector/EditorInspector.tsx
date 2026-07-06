import {
  BringToFront,
  Copy,
  Eye,
  EyeOff,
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

import { InspectorIconButton } from "./InspectorIconButton"
import { AppearanceSection } from "./sections/AppearanceSection"
import { ExportSection } from "./sections/ExportSection"
import { FillSection } from "./sections/FillSection"
import { StrokeSection } from "./sections/StrokeSection"
import { TransformSection } from "./sections/TransformSection"
import { TypographySection } from "./sections/TypographySection"
import { VariablesSection } from "./sections/VariablesSection"

export function EditorInspector() {
  const selection = useSelectionState()
  const { getCommand, runCommand } = useEditorCommands()
  const duplicateCommand = getCommand("selection.duplicate")
  const deleteCommand = getCommand("selection.delete")
  const frontCommand = getCommand("selection.bringToFront")
  const backCommand = getCommand("selection.sendToBack")
  const undoCommand = getCommand("edit.undo")
  const redoCommand = getCommand("edit.redo")

  if (selection.selectedCount === 0) {
    return null
  }

  const selectedLabel =
    selection.selectedCount === 1
      ? (selection.selectedNode?.name ?? selection.selectedNodeType ?? "Object")
      : `${selection.selectedCount} selected`
  const selectedMeta =
    selection.selectedCount === 1
      ? (selection.selectedNodeType ?? "Selection")
      : "Selection"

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
          className="fixed top-20 left-4 z-20 flex max-h-[calc(100vh-6rem)] w-[19.5rem] flex-col overflow-hidden rounded-3xl border border-border/70 bg-background/86 shadow-xl shadow-black/8 backdrop-blur-xl"
          data-testid="editor-inspector"
        >
          <div className="border-b border-border/70 p-4">
            <div className="flex items-start gap-3">
              <button
                aria-label={
                  visibilityState === "hidden"
                    ? "Show selection"
                    : "Hide selection"
                }
                className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-border/70 bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={appearanceActions.toggleVisibility}
                type="button"
              >
                {visibilityState === "hidden" ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-sm font-semibold">
                  {selectedLabel}
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {selectedMeta}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1">
              <InspectorIconButton
                disabled={!undoCommand.enabled}
                label="Undo"
                onClick={() => runCommand("edit.undo")}
              >
                <Undo2 />
              </InspectorIconButton>
              <InspectorIconButton
                disabled={!redoCommand.enabled}
                label="Redo"
                onClick={() => runCommand("edit.redo")}
              >
                <Redo2 />
              </InspectorIconButton>
              <div className="mx-1 h-5 w-px bg-border" />
              <InspectorIconButton
                disabled={!duplicateCommand.enabled}
                label="Duplicate"
                onClick={() => runCommand("selection.duplicate")}
              >
                <Copy />
              </InspectorIconButton>
              <InspectorIconButton
                disabled={!frontCommand.enabled}
                label="Bring to front"
                onClick={() => runCommand("selection.bringToFront")}
              >
                <BringToFront />
              </InspectorIconButton>
              <InspectorIconButton
                disabled={!backCommand.enabled}
                label="Send to back"
                onClick={() => runCommand("selection.sendToBack")}
              >
                <SendToBack />
              </InspectorIconButton>
              <InspectorIconButton
                destructive
                disabled={!deleteCommand.enabled}
                label="Delete"
                onClick={() => runCommand("selection.delete")}
              >
                <Trash2 />
              </InspectorIconButton>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto">
            <TransformSection />
            <AppearanceSection
              actions={appearanceActions}
              cornerRadiusValue={cornerRadiusValue}
              hasCornerRadius={hasCornerRadius}
              opacityPercent={opacityPercent}
            />
            <FillSection />
            <StrokeSection />
            <TypographySection />
            <ExportSection />
            <VariablesSection />
          </div>
        </aside>
      )}
    </AppearanceControlsRoot>
  )
}
