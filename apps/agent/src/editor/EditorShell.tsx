import { useEffect, type ReactNode } from "react"
import type { Editor } from "@workspace/open-pencil-react"
import { useTheme } from "@/components/theme-provider"

import { AIGenerationProvider } from "./ai/AIGenerationContext"
import { EditorCanvas } from "./canvas/EditorCanvas"
import { EditorInspector } from "./inspector/EditorInspector"
import { EditorToolbar } from "./toolbar/EditorToolbar"

// CanvasKit cannot read CSS: keep in step with --background in theme.css.
const LIGHT_CANVAS_COLOR = { r: 245 / 255, g: 245 / 255, b: 244 / 255, a: 1 }
const DARK_CANVAS_COLOR = { r: 15 / 255, g: 15 / 255, b: 15 / 255, a: 1 }

function EditorThemeSync({ editor }: { editor: Editor }) {
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    const syncCanvasTheme = () => {
      const color =
        resolvedTheme === "dark" ? DARK_CANVAS_COLOR : LIGHT_CANVAS_COLOR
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
  children,
  density = "default",
  documentTitle,
  editor,
  mode = "fullscreen",
  onDocumentTitleCommit,
}: {
  children?: ReactNode
  density?: "compact" | "default"
  documentTitle: string
  editor: Editor
  mode?: "embedded" | "fullscreen"
  onDocumentTitleCommit: (title: string) => void
}) {
  const embedded = mode === "embedded"
  const compact = density === "compact"

  return (
    <AIGenerationProvider editor={editor}>
      <div
        className={
          embedded
            ? "relative size-full overflow-hidden bg-background text-foreground"
            : "relative h-dvh w-dvw overflow-hidden bg-background text-foreground"
        }
        data-editor-density={density}
        data-editor-mode={mode}
      >
        <EditorThemeSync editor={editor} />
        <div
          className={`pointer-events-none absolute inset-x-0 z-30 px-3 ${
            embedded ? "top-2" : "top-4"
          }`}
        >
          <div
            className={`pointer-events-auto mx-auto flex w-fit ${
              compact ? "origin-top scale-[0.62]" : ""
            }`}
          >
            <EditorToolbar editor={editor} />
          </div>
        </div>
        <EditorCanvas />
        <EditorInspector
          density={density}
          documentTitle={documentTitle}
          mode={mode}
          onDocumentTitleCommit={onDocumentTitleCommit}
        />
        {children}
      </div>
    </AIGenerationProvider>
  )
}
