import {
  Component,
  lazy,
  Suspense,
  type ErrorInfo,
  type ReactNode,
} from "react"
import { CircleAlert, LoaderCircle, Sparkles } from "lucide-react"

import { AgentConnectionStatus } from "@/agent/AgentConnectionStatus"

import { AI_ASSISTANT_DOCK_ENABLED } from "../constants"

const DesignerAssistant = lazy(() =>
  import("./DesignerAssistant").then((module) => ({
    default: module.DesignerAssistant,
  }))
)

class AssistantErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Designer assistant failed", error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
          <CircleAlert className="size-6 text-destructive" />
          <p className="text-ui-body font-medium">Assistant unavailable</p>
          <p className="text-ui-small text-muted-foreground">
            Check the local agent service and reload the editor.
          </p>
        </div>
      )
    }

    return this.props.children
  }
}

export function AIAssistantDock() {
  if (!AI_ASSISTANT_DOCK_ENABLED) {
    return null
  }

  return (
    <aside
      aria-label="AI assistant"
      className="fixed top-20 right-4 z-20 flex h-[calc(100vh-6rem)] w-88 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-editor-panel border border-editor-border bg-editor-panel/96 text-editor-text shadow-editor-panel backdrop-blur-xl"
    >
      <div className="flex items-center gap-2 border-b border-editor-border px-4 py-3">
        <Sparkles className="size-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 text-ui-title font-semibold">
          Designer AI
        </span>
        <span className="text-ui-small font-normal">
          <AgentConnectionStatus />
        </span>
      </div>
      <AssistantErrorBoundary>
        <Suspense
          fallback={
            <div className="text-ui-small flex flex-1 items-center justify-center gap-2 text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" />
              Loading assistant
            </div>
          }
        >
          <DesignerAssistant />
        </Suspense>
      </AssistantErrorBoundary>
    </aside>
  )
}
