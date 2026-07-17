import {
  Component,
  lazy,
  Suspense,
  type ErrorInfo,
  type ReactNode,
} from "react"
import { CircleAlert, LoaderCircle } from "lucide-react"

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
        <div className="fixed right-4 bottom-4 z-50 flex w-72 items-start gap-2 rounded-editor-panel border border-destructive/30 bg-editor-panel p-3 text-destructive shadow-editor-panel">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="text-ui-title font-medium">Assistant unavailable</p>
            <p className="text-ui-small mt-0.5 text-editor-text-muted">
              Reload the editor to try again.
            </p>
          </div>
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
    <AssistantErrorBoundary>
      <Suspense
        fallback={
          <div
            aria-label="Loading Designer AI"
            className="fixed right-4 bottom-4 z-40 grid size-12 place-items-center rounded-full border border-editor-border bg-editor-panel text-editor-text-muted shadow-editor-panel"
          >
            <LoaderCircle className="size-4 animate-spin" />
          </div>
        }
      >
        <DesignerAssistant />
      </Suspense>
    </AssistantErrorBoundary>
  )
}
