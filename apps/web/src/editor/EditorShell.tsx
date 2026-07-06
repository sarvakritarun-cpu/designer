import type { Editor } from "@workspace/open-pencil-react"

import { AIAssistantDock } from "./ai/AIAssistantDock"
import { EditorCanvas } from "./canvas/EditorCanvas"
import { EditorInspector } from "./inspector/EditorInspector"
import { EditorToolbar } from "./toolbar/EditorToolbar"

export function EditorShell({ editor }: { editor: Editor }) {
  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-x-0 top-4 z-30 px-3">
        <div className="pointer-events-auto mx-auto flex w-fit">
          <EditorToolbar editor={editor} />
        </div>
      </div>
      <EditorCanvas />
      <EditorInspector />
      <AIAssistantDock />
    </div>
  )
}
