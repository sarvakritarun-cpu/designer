import type {
  ReasoningMessagePartProps,
  ToolCallMessagePartProps,
} from "@assistant-ui/react"
import {
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
} from "@assistant-ui/react"
import {
  ArrowDown,
  Check,
  CircleAlert,
  LoaderCircle,
  SendHorizontal,
  Sparkles,
  Square,
  Wrench,
} from "lucide-react"

import { getToolProgressLabel } from "./tool-status"

const SUGGESTIONS = [
  "Create an Instagram post for a summer sale",
  "Make a bold event announcement",
  "Improve the spacing and visual hierarchy",
]

function PlanningPart({ status }: ReasoningMessagePartProps) {
  if (status.type !== "running") {
    return null
  }

  return (
    <div className="text-ui-small my-2 flex items-center gap-2 text-muted-foreground">
      <LoaderCircle className="size-3.5 animate-spin" />
      Planning the design
    </div>
  )
}

function ToolProgress({
  approval,
  isError,
  respondToApproval,
  status,
  toolName,
}: ToolCallMessagePartProps) {
  const complete = status.type === "complete"
  const failed = isError || status.type === "incomplete"
  const waitingForApproval =
    approval &&
    approval.approved === undefined &&
    approval.resolution === undefined

  return (
    <div className="text-ui-small my-2 rounded-editor-control border border-editor-border bg-editor-control/60 px-3 py-2.5">
      <div className="flex items-center gap-2">
        {failed ? (
          <CircleAlert className="size-3.5 shrink-0 text-destructive" />
        ) : complete ? (
          <Check className="size-3.5 shrink-0 text-emerald-500" />
        ) : (
          <LoaderCircle className="size-3.5 shrink-0 animate-spin text-primary" />
        )}
        <span className="min-w-0 flex-1 truncate">
          {failed
            ? `Could not finish ${getToolProgressLabel(toolName, false).toLowerCase()}`
            : getToolProgressLabel(toolName, complete)}
        </span>
      </div>

      {waitingForApproval ? (
        <div className="mt-2 border-t border-editor-border pt-2">
          <p className="mb-2 text-editor-text">
            This canvas action needs your approval.
          </p>
          <div className="flex gap-2">
            <button
              className="rounded-md bg-primary px-2.5 py-1.5 font-medium text-primary-foreground hover:bg-primary/90"
              onClick={() => respondToApproval({ approved: true })}
              type="button"
            >
              Allow
            </button>
            <button
              className="rounded-md border border-editor-border px-2.5 py-1.5 hover:bg-editor-control-hover"
              onClick={() => respondToApproval({ approved: false })}
              type="button"
            >
              Deny
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end px-3 py-2">
      <div className="text-ui-body max-w-[88%] rounded-2xl rounded-br-md bg-primary px-3 py-2 text-primary-foreground">
        <MessagePrimitive.Parts />
      </div>
    </MessagePrimitive.Root>
  )
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="px-3 py-2">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/12 text-primary">
          <Sparkles className="size-3.5" />
        </span>
        <div className="text-ui-body min-w-0 flex-1 leading-relaxed text-editor-text [&_p]:m-0">
          <MessagePrimitive.Parts
            components={{
              Reasoning: PlanningPart,
              tools: { Fallback: ToolProgress },
            }}
          />
          <MessagePrimitive.Error>
            <div className="text-ui-small mt-2 flex gap-2 rounded-md bg-destructive/10 p-2 text-destructive">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              The agent stopped unexpectedly. You can retry your prompt.
            </div>
          </MessagePrimitive.Error>
        </div>
      </div>
    </MessagePrimitive.Root>
  )
}

function EmptyThread() {
  return (
    <ThreadPrimitive.Empty>
      <div className="flex min-h-full flex-col justify-center px-5 py-8">
        <span className="mb-3 flex size-9 items-center justify-center rounded-xl bg-primary/12 text-primary">
          <Sparkles className="size-5" />
        </span>
        <h2 className="text-ui-title font-semibold text-editor-text">
          What should we design?
        </h2>
        <p className="text-ui-body mt-1 leading-relaxed text-muted-foreground">
          Describe an Instagram post. The result will stay fully editable on
          your canvas.
        </p>
        <div className="mt-5 grid gap-2">
          {SUGGESTIONS.map((suggestion) => (
            <ThreadPrimitive.Suggestion
              className="text-ui-small rounded-lg border border-editor-border bg-editor-control/50 px-3 py-2 text-left text-editor-text transition-colors hover:bg-editor-control-hover disabled:cursor-not-allowed disabled:opacity-50"
              key={suggestion}
              prompt={suggestion}
              send
            >
              {suggestion}
            </ThreadPrimitive.Suggestion>
          ))}
        </div>
      </div>
    </ThreadPrimitive.Empty>
  )
}

function Composer() {
  return (
    <div className="border-t border-editor-border bg-editor-panel p-3">
      <ComposerPrimitive.Root className="relative rounded-xl border border-editor-border bg-editor-control shadow-sm focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/10">
        <ComposerPrimitive.Input
          aria-label="Describe a design"
          className="text-ui-body max-h-36 min-h-20 w-full resize-none bg-transparent px-3 pt-3 pb-11 text-editor-text outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60"
          placeholder="Describe the design you want…"
          rows={3}
        />
        <div className="absolute right-2 bottom-2 flex items-center gap-1">
          <ThreadPrimitive.If running>
            <ComposerPrimitive.Cancel
              aria-label="Stop generating"
              className="text-destructive-foreground flex size-7 items-center justify-center rounded-md bg-destructive hover:bg-destructive/90"
            >
              <Square className="size-3 fill-current" />
            </ComposerPrimitive.Cancel>
          </ThreadPrimitive.If>
          <ThreadPrimitive.If running={false}>
            <ComposerPrimitive.Send
              aria-label="Send prompt"
              className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <SendHorizontal className="size-3.5" />
            </ComposerPrimitive.Send>
          </ThreadPrimitive.If>
        </div>
      </ComposerPrimitive.Root>
      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <Wrench className="size-3" />
        The agent edits the open canvas through Designer MCP.
      </div>
    </div>
  )
}

export function DesignerThread({ error }: { error: Error | null }) {
  return (
    <ThreadPrimitive.Root className="flex min-h-0 flex-1 flex-col">
      {error ? (
        <div className="text-ui-small mx-3 mt-3 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2 text-destructive">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
          <span className="min-w-0 flex-1">{error.message}</span>
        </div>
      ) : null}
      <ThreadPrimitive.Viewport className="min-h-0 flex-1 overflow-y-auto py-2">
        <EmptyThread />
        <ThreadPrimitive.Messages
          components={{
            UserMessage,
            AssistantMessage,
          }}
        />
        <ThreadPrimitive.ScrollToBottom
          aria-label="Scroll to latest message"
          className="sticky bottom-2 mx-auto flex size-7 items-center justify-center rounded-full border border-editor-border bg-editor-panel text-muted-foreground shadow-sm hover:text-editor-text disabled:hidden"
        >
          <ArrowDown className="size-3.5" />
        </ThreadPrimitive.ScrollToBottom>
      </ThreadPrimitive.Viewport>
      <Composer />
    </ThreadPrimitive.Root>
  )
}
