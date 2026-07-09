import { Sparkles } from "lucide-react"

import { AI_ASSISTANT_DOCK_ENABLED } from "../constants"

export function AIAssistantDock() {
  if (!AI_ASSISTANT_DOCK_ENABLED) {
    return null
  }

  return (
    <aside
      aria-label="AI assistant"
      className="fixed top-20 right-4 z-20 flex h-[calc(100vh-6rem)] w-88 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-editor-panel border border-editor-border bg-editor-panel/96 text-editor-text shadow-editor-panel backdrop-blur-xl"
    >
      <div className="flex items-center gap-2 border-b border-editor-border p-4 text-ui-title font-semibold">
        <Sparkles className="size-4 text-primary" />
        AI
      </div>
      <div className="min-h-0 flex-1" />
    </aside>
  )
}
