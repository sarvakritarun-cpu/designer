import { Maximize2, ZoomIn, ZoomOut } from "lucide-react"

import {
  ToolbarItem,
  ToolbarRoot,
  useEditorCommands,
  useViewportState,
  type Editor,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"

import { toolIcon } from "./tool-icons"
import { ToolbarExportMenu } from "./ToolbarExportMenu"
import { ToolButton } from "./ToolButton"
import { ThemeMenu } from "./ThemeMenu"
import { PersistenceMenu } from "../persistence/PersistenceMenu"
import type { DocumentPersistence } from "../persistence/use-document-persistence"

export function EditorToolbar({
  editor,
  persistence,
}: {
  editor: Editor
  persistence: DocumentPersistence
}) {
  const { runCommand } = useEditorCommands()
  const viewport = useViewportState()
  const zoomPercent = Math.round(viewport.zoom * 100)

  return (
    <header
      className="relative flex items-center justify-between gap-2 rounded-full border border-editor-border bg-editor-panel/96 px-2 py-1.5 text-editor-text shadow-editor-panel backdrop-blur-xl"
      data-testid="editor-toolbar"
    >
      <div className="flex min-w-0 items-center gap-1">
        <ToolbarRoot>
          {({ tools }) => (
            <>
              {tools.map((tool, index) => (
                <ToolbarItem key={tool.key} tool={tool.key}>
                  {({ actions, active }) => (
                    <>
                      {index === 2 && (
                        <div className="mx-1 h-5 w-px bg-editor-border" />
                      )}
                      <ToolButton
                        active={active}
                        label={tool.label}
                        onClick={actions.select}
                      >
                        {toolIcon(tool)}
                      </ToolButton>
                    </>
                  )}
                </ToolbarItem>
              ))}
            </>
          )}
        </ToolbarRoot>
        <div className="mx-1 h-5 w-px bg-editor-border" />
        <ToolButton
          label="Zoom out"
          onClick={() => editor.applyZoom(120, 400, 300)}
        >
          <ZoomOut />
        </ToolButton>
        <Button
          className="h-7 min-w-14 rounded-full px-2 text-ui-control tabular-nums"
          onClick={() => runCommand("view.zoom100")}
          size="sm"
          type="button"
          variant="ghost"
        >
          {zoomPercent}%
        </Button>
        <ToolButton
          label="Zoom in"
          onClick={() => editor.applyZoom(-120, 400, 300)}
        >
          <ZoomIn />
        </ToolButton>
        <ToolButton label="Fit" onClick={() => runCommand("view.zoomFit")}>
          <Maximize2 />
        </ToolButton>
      </div>
      <div className="flex items-center gap-1">
        <div className="mx-1 h-5 w-px bg-editor-border" />
        <PersistenceMenu persistence={persistence} />
        <ThemeMenu />
        <ToolbarExportMenu />
      </div>
    </header>
  )
}
