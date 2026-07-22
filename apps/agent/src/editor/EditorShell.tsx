import { useEffect } from "react"
import type { Editor } from "@workspace/open-pencil-react"
import { useTheme } from "@/components/theme-provider"

import { AIAssistantDock } from "./ai/AIAssistantDock"
import { AIGenerationProvider } from "./ai/AIGenerationContext"
import { EditorCanvas } from "./canvas/EditorCanvas"
import { EditorInspector } from "./inspector/EditorInspector"
import { EditorToolbar } from "./toolbar/EditorToolbar"

const CREAM_CANVAS_COLOR = { r: 247 / 255, g: 244 / 255, b: 237 / 255, a: 1 }
const DARK_CANVAS_COLOR = { r: 21 / 255, g: 20 / 255, b: 19 / 255, a: 1 }
const SHOW_EVE_CHAT_PANEL = false

function EditorThemeSync({ editor }: { editor: Editor }) {
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    const syncCanvasTheme = () => {
      const color =
        resolvedTheme === "dark" ? DARK_CANVAS_COLOR : CREAM_CANVAS_COLOR
      editor.setPageColor({ ...color })
    }
    const handlePageChanged = () => {
      queueMicrotask(syncCanvasTheme)
    }

    syncCanvasTheme()
    return editor.onEditorEvent("page:changed", handlePageChanged)
  }, [editor, resolvedTheme])

  return null
}

export function EditorShell({
  documentTitle,
  editor,
  onDocumentTitleCommit,
}: {
  documentTitle: string
  editor: Editor
  onDocumentTitleCommit: (title: string) => void
}) {
  return (
    <AIGenerationProvider editor={editor}>
      <div className="relative h-dvh w-dvw overflow-hidden bg-editor-canvas text-editor-text">
        <EditorThemeSync editor={editor} />
        <div className="pointer-events-none absolute inset-x-0 top-4 z-30 px-3">
          <div className="pointer-events-auto mx-auto flex w-fit">
            <EditorToolbar editor={editor} />
          </div>
        </div>
        <EditorCanvas />
        <EditorInspector
          documentTitle={documentTitle}
          onDocumentTitleCommit={onDocumentTitleCommit}
        />
        {SHOW_EVE_CHAT_PANEL ? <AIAssistantDock /> : null}
      </div>
    </AIGenerationProvider>
  )
}
