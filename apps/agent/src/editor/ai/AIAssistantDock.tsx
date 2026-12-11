import {
  Component,
  lazy,
  Suspense,
  type ErrorInfo,
  type ReactNode,
} from "react"
import { CircleAlert, LoaderCircle } from "lucide-react"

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
        <div className="fixed right-4 bottom-4 z-50 flex w-72 items-start gap-2 rounded-xl border border-destructive/30 bg-panel p-3 text-destructive shadow-md">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="text-sm font-medium">Assistant unavailable</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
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
  return (
    <AssistantErrorBoundary>
      <Suspense
        fallback={
          <div
            aria-label="Loading Designer AI"
            className="fixed right-4 bottom-4 z-40 grid size-12 place-items-center rounded-full border border-border bg-panel text-muted-foreground shadow-md"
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
