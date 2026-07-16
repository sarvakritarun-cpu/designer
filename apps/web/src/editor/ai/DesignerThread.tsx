import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import type {
  ReasoningMessagePartProps,
  ToolCallMessagePartProps,
} from "@assistant-ui/react"
import {
  ActionBarPrimitive,
  ComposerPrimitive,
  groupPartByType,
  MessagePartPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
} from "@assistant-ui/react"
import { useSelectionState } from "@workspace/open-pencil-react/editor"
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@workspace/ui/components/marker"
import {
  ArrowDown,
  BrainCircuit,
  Check,
  ChevronRight,
  CircleAlert,
  Copy,
  LoaderCircle,
  MousePointer2,
  SendHorizontal,
  ShieldCheck,
  ShieldX,
  Sparkles,
  Square,
  Wrench,
} from "lucide-react"

import { formatToolInputSummary } from "./tool-input-summary"
import {
  getEffectiveToolName,
  getToolActivityColorClass,
  getToolActivityPresentation,
} from "./tool-activity"
import { getToolProgressLabel } from "./tool-status"

const SUGGESTIONS = [
  "Create an Instagram post for a summer sale",
  "Make a bold event announcement",
  "Improve the spacing and visual hierarchy",
  "Apply my brand style to this design",
]

const ApprovalErrorVersionContext = createContext(0)
const ASSISTANT_PART_GROUPING = groupPartByType({
  reasoning: ["group-activity"],
  "tool-call": ["group-activity"],
  "standalone-tool-call": [],
})

function SelectionContextPill() {
  const selection = useSelectionState()
  const label =
    selection.selectedCount === 0
      ? "Editing the current canvas"
      : selection.selectedCount === 1
        ? `${selection.selectedNodeType?.toLowerCase() ?? "element"} selected`
        : `${selection.selectedCount} elements selected`

  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-editor-border bg-editor-control px-2 py-1 text-ui-meta text-editor-text-muted">
      <MousePointer2 className="size-3 shrink-0" />
      <span className="truncate">{label}</span>
    </span>
  )
}

function ActivityGroup({
  children,
  running,
  stepCount,
  waitingForApproval,
}: {
  children: ReactNode
  running: boolean
  stepCount: number
  waitingForApproval: boolean
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null)
  const initializedRef = useRef(false)
  const previousRunningRef = useRef(false)

  useEffect(() => {
    const details = detailsRef.current
    if (!details) {
      return
    }

    if (!initializedRef.current || previousRunningRef.current !== running) {
      details.open = running
      initializedRef.current = true
    }

    previousRunningRef.current = running
  }, [running])

  return (
    <details
      className="group/activity my-2 overflow-hidden rounded-editor-section border border-editor-border bg-editor-surface/65"
      ref={detailsRef}
    >
      <summary className="cursor-pointer list-none px-3 py-2.5 marker:hidden">
        <Marker render={<span />} role={running ? "status" : undefined}>
          <MarkerIcon
            className={
              waitingForApproval
                ? "bg-agent-review/10 text-agent-review"
                : "bg-agent-edit/10 text-agent-edit"
            }
          >
            {waitingForApproval ? (
              <ShieldCheck className="size-3.5 text-agent-review" />
            ) : running ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : (
              <Sparkles className="size-3.5" />
            )}
          </MarkerIcon>
          <MarkerContent
            className={
              running && !waitingForApproval
                ? "flex-1 agent-shimmer"
                : "flex-1 text-editor-text"
            }
          >
            {waitingForApproval
              ? "Waiting for your approval"
              : running
                ? "Designing your canvas…"
                : `Design work completed · ${stepCount} ${stepCount === 1 ? "step" : "steps"}`}
          </MarkerContent>
          <ChevronRight className="size-3.5 shrink-0 text-editor-text-muted transition-transform group-open/activity:rotate-90" />
        </Marker>
      </summary>
      <div className="relative border-t border-editor-border px-3 py-2 before:absolute before:top-2 before:bottom-2 before:left-[1.36rem] before:w-px before:bg-editor-border">
        <div className="relative space-y-0.5">{children}</div>
      </div>
    </details>
  )
}

export function ReasoningPart({ status, text }: ReasoningMessagePartProps) {
  const running = status.type === "running"
  const hasReasoning = text.trim().length > 0

  if (!hasReasoning && !running) {
    return null
  }

  if (!hasReasoning) {
    return (
      <Marker className="py-1.5 pl-0.5" role="status">
        <MarkerIcon className="bg-agent-edit/10 text-agent-edit">
          <BrainCircuit className="size-3.5" />
        </MarkerIcon>
        <MarkerContent className="agent-shimmer">
          Planning the design…
        </MarkerContent>
      </Marker>
    )
  }

  return (
    <details className="group/reasoning py-0.5">
      <summary className="cursor-pointer list-none rounded-editor-control py-1.5 pl-0.5 marker:hidden hover:bg-editor-control-hover">
        <Marker render={<span />} role={running ? "status" : undefined}>
          <MarkerIcon className="bg-agent-edit/10 text-agent-edit">
            <BrainCircuit className="size-3.5" />
          </MarkerIcon>
          <MarkerContent
            className={
              running ? "flex-1 agent-shimmer" : "flex-1 text-editor-text-muted"
            }
          >
            {running ? "Thinking through the design…" : "Model reasoning"}
          </MarkerContent>
          <ChevronRight className="size-3.5 shrink-0 text-editor-text-muted transition-transform group-open/reasoning:rotate-90" />
        </Marker>
      </summary>
      <div className="mr-1 ml-7 max-h-52 overflow-auto rounded-editor-control border border-editor-border bg-editor-panel/70 px-3 py-2">
        <pre className="text-ui-small font-sans leading-relaxed whitespace-pre-wrap text-editor-text-muted">
          {text}
        </pre>
      </div>
    </details>
  )
}

function ToolStatusIcon({
  complete,
  failed,
  running,
}: {
  complete: boolean
  failed: boolean
  running: boolean
}) {
  if (failed) {
    return <CircleAlert className="size-3.5 text-destructive" />
  }
  if (complete) {
    return <Check className="size-3.5 text-emerald-500" />
  }
  if (running) {
    return (
      <LoaderCircle className="size-3.5 animate-spin text-editor-text-muted" />
    )
  }
  return null
}

function ToolActivityDetails({
  args,
  toolName,
}: {
  args: unknown
  toolName: string
}) {
  return (
    <div className="mr-1 ml-7 rounded-editor-control border border-editor-border bg-editor-panel/70 p-2">
      <div className="mb-1 text-[10px] font-medium tracking-wide text-editor-text-muted uppercase">
        {getEffectiveToolName(toolName, args)}
      </div>
      <pre className="max-h-40 overflow-auto font-mono text-[10px] leading-relaxed whitespace-pre-wrap text-editor-text-muted">
        {formatToolInputSummary(args)}
      </pre>
    </div>
  )
}

function ApprovalCard({
  approval,
  args,
  failed,
  pendingDecision,
  respond,
  status,
  submitting,
  toolName,
}: Pick<ToolCallMessagePartProps, "approval" | "args" | "toolName"> & {
  failed: boolean
  pendingDecision: PendingApprovalDecision | null
  respond: (approved: boolean) => void
  status: ToolCallMessagePartProps["status"]
  submitting: boolean
}) {
  const presentation = getToolActivityPresentation(toolName, args)
  const approvalApproved = approval?.approved === true
  const approvalDenied = approval?.approved === false
  const approvalPending =
    approval?.approved === undefined && approval?.resolution === undefined
  const running = status.type === "running"
  const complete = status.type === "complete"
  const title = approvalPending
    ? "Review this canvas action"
    : approvalDenied
      ? "Canvas action denied"
      : failed
        ? `Could not finish ${presentation.runningLabel.toLowerCase()}`
        : running
          ? presentation.runningLabel
          : complete
            ? presentation.completeLabel
            : "Canvas action approved"

  return (
    <div className="my-2 ml-0.5 rounded-editor-section border border-agent-review/35 bg-agent-review/6 p-3 shadow-sm">
      <div className="flex items-start gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-agent-review/12 text-agent-review">
          {approvalPending ? (
            <ShieldCheck className="size-3.5" />
          ) : failed || approvalDenied ? (
            <ShieldX className="size-3.5" />
          ) : running ? (
            <LoaderCircle className="size-3.5 animate-spin" />
          ) : (
            <Check className="size-3.5" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-ui-title font-semibold text-editor-text">
            {title}
          </div>
          {approvalPending ? (
            <p className="text-ui-small mt-0.5 leading-relaxed text-editor-text-muted">
              {presentation.runningLabel}. Approve only if this matches what you
              asked Designer AI to do.
            </p>
          ) : null}
          <details className="mt-2">
            <summary className="cursor-pointer text-ui-meta text-editor-text-muted hover:text-editor-text">
              Review details
            </summary>
            <ToolActivityDetails args={args} toolName={toolName} />
          </details>

          {approvalPending ? (
            <div className="mt-3 flex gap-2">
              <button
                className="h-7 rounded-full bg-primary px-3 text-ui-control font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={submitting}
                onClick={() => respond(true)}
                type="button"
              >
                {submitting && pendingDecision?.approved
                  ? "Allowing…"
                  : "Allow"}
              </button>
              <button
                className="h-7 rounded-full border border-editor-border bg-editor-panel px-3 text-ui-control font-medium text-editor-text transition-colors hover:bg-editor-control-hover disabled:cursor-not-allowed disabled:opacity-50"
                disabled={submitting}
                onClick={() => respond(false)}
                type="button"
              >
                {submitting && !pendingDecision?.approved ? "Denying…" : "Deny"}
              </button>
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-1.5 text-ui-control text-editor-text-muted">
              {approvalApproved ? (
                <ShieldCheck className="size-3.5 text-emerald-500" />
              ) : (
                <ShieldX className="size-3.5" />
              )}
              {approvalApproved
                ? "Approved"
                : approval?.resolution === "expired"
                  ? "Approval expired"
                  : approval?.resolution === "cancelled"
                    ? "Approval cancelled"
                    : "Denied"}
              {approval?.reason ? `: ${approval.reason}` : null}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

type PendingApprovalDecision = {
  approved: boolean
  errorVersion: number
}

export function ToolProgress({
  approval,
  args,
  isError,
  respondToApproval,
  status,
  toolName,
}: ToolCallMessagePartProps) {
  const approvalErrorVersion = useContext(ApprovalErrorVersionContext)
  const submissionLockRef = useRef<PendingApprovalDecision | null>(null)
  const [pendingDecision, setPendingDecision] =
    useState<PendingApprovalDecision | null>(null)
  const complete = status.type === "complete"
  const failed = isError || status.type === "incomplete"
  const waitingForApproval =
    approval &&
    approval.approved === undefined &&
    approval.resolution === undefined
  const submittingApproval =
    waitingForApproval && pendingDecision?.errorVersion === approvalErrorVersion
  const presentation = getToolActivityPresentation(toolName, args)
  const Icon = presentation.icon
  const progressLabel = failed
    ? `Could not finish ${getToolProgressLabel(toolName, false, args).toLowerCase()}`
    : getToolProgressLabel(toolName, complete, args)

  const submitApproval = (approved: boolean) => {
    if (submissionLockRef.current?.errorVersion === approvalErrorVersion) {
      return
    }

    const decision = { approved, errorVersion: approvalErrorVersion }
    submissionLockRef.current = decision
    setPendingDecision(decision)

    try {
      respondToApproval({ approved })
    } catch {
      submissionLockRef.current = null
      setPendingDecision(null)
    }
  }

  if (approval) {
    return (
      <ApprovalCard
        approval={approval}
        args={args}
        failed={Boolean(failed)}
        pendingDecision={pendingDecision}
        respond={submitApproval}
        status={status}
        submitting={Boolean(submittingApproval)}
        toolName={toolName}
      />
    )
  }

  return (
    <details className="group/tool rounded-editor-control py-0.5">
      <summary className="cursor-pointer list-none rounded-editor-control py-1.5 pl-0.5 marker:hidden hover:bg-editor-control-hover">
        <Marker
          render={<span />}
          role={status.type === "running" ? "status" : undefined}
        >
          <MarkerIcon
            className={getToolActivityColorClass(presentation.category)}
          >
            <Icon className="size-3.5" />
          </MarkerIcon>
          <MarkerContent
            className={
              status.type === "running"
                ? "flex-1 agent-shimmer"
                : "flex-1 text-editor-text-muted"
            }
          >
            {progressLabel}
          </MarkerContent>
          <ToolStatusIcon
            complete={complete}
            failed={Boolean(failed)}
            running={status.type === "running"}
          />
          <ChevronRight className="size-3.5 shrink-0 text-editor-text-muted transition-transform group-open/tool:rotate-90" />
        </Marker>
      </summary>
      <ToolActivityDetails args={args} toolName={toolName} />
    </details>
  )
}

function UserMessage() {
  return (
    <MessagePrimitive.Root className="flex justify-end px-4 py-2">
      <div className="text-ui-body max-w-[88%] rounded-2xl rounded-br-md border border-editor-border bg-editor-control-active px-3.5 py-2.5 text-editor-text shadow-sm">
        <MessagePrimitive.Parts />
      </div>
    </MessagePrimitive.Root>
  )
}

function AssistantTextPart() {
  return (
    <p className="my-0 whitespace-pre-line">
      <MessagePartPrimitive.Text />
      <MessagePartPrimitive.InProgress>
        <span className="ml-1 inline-block size-1.5 animate-pulse rounded-full bg-editor-text-muted align-middle" />
      </MessagePartPrimitive.InProgress>
    </p>
  )
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root className="px-4 py-3">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-button-inset">
          <Sparkles className="size-3.5" />
        </span>
        <div className="text-ui-body min-w-0 flex-1 leading-relaxed text-editor-text">
          <MessagePrimitive.GroupedParts
            groupBy={ASSISTANT_PART_GROUPING}
            indicator="empty"
          >
            {({ part, children }) => {
              switch (part.type) {
                case "group-activity":
                  return (
                    <ActivityGroup
                      running={
                        part.status.type === "running" ||
                        part.status.type === "requires-action"
                      }
                      stepCount={part.indices.length}
                      waitingForApproval={
                        part.status.type === "requires-action"
                      }
                    >
                      {children}
                    </ActivityGroup>
                  )
                case "reasoning":
                  return <ReasoningPart {...part} />
                case "tool-call":
                  return part.toolUI ?? <ToolProgress {...part} />
                case "text":
                  return <AssistantTextPart />
                case "image":
                  return <MessagePartPrimitive.Image />
                case "indicator":
                  return (
                    <Marker className="my-2" role="status">
                      <MarkerIcon className="bg-agent-edit/10 text-agent-edit">
                        <LoaderCircle className="size-3.5 animate-spin" />
                      </MarkerIcon>
                      <MarkerContent className="agent-shimmer">
                        Getting started…
                      </MarkerContent>
                    </Marker>
                  )
                default:
                  return null
              }
            }}
          </MessagePrimitive.GroupedParts>
          <MessagePrimitive.Error>
            <div className="text-ui-small mt-3 flex gap-2 rounded-editor-section border border-destructive/20 bg-destructive/8 p-3 text-destructive">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Designer AI stopped unexpectedly. Send your request again to
                continue from the current canvas.
              </span>
            </div>
          </MessagePrimitive.Error>
          <ActionBarPrimitive.Root
            autohide="not-last"
            className="mt-2 flex min-h-7 items-center"
            hideWhenRunning
          >
            <ActionBarPrimitive.Copy asChild>
              <button
                aria-label="Copy response"
                className="grid size-7 place-items-center rounded-full text-editor-text-muted transition-colors hover:bg-editor-control-hover hover:text-editor-text"
                title="Copy response"
                type="button"
              >
                <Copy className="size-3.5" />
              </button>
            </ActionBarPrimitive.Copy>
          </ActionBarPrimitive.Root>
        </div>
      </div>
    </MessagePrimitive.Root>
  )
}

function EmptyThread() {
  return (
    <ThreadPrimitive.Empty>
      <div className="flex min-h-full flex-col justify-start px-5 py-6 sm:justify-center sm:py-8">
        <span className="mb-4 grid size-10 place-items-center rounded-full bg-primary text-primary-foreground shadow-button-inset">
          <BrainCircuit className="size-3.5 shrink-0" />
        </span>
        <h2 className="text-lg font-semibold tracking-tight text-editor-text">
          What should we design?
        </h2>
        <p className="text-ui-small mt-1 max-w-72 leading-relaxed text-editor-text-muted">
          Describe the result you want. Designer AI will build it directly on
          your editable canvas.
        </p>
        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SUGGESTIONS.map((suggestion) => (
            <ThreadPrimitive.Suggestion
              className="text-ui-small min-h-14 rounded-editor-section border border-editor-border bg-editor-control/45 px-3 py-2.5 text-left leading-snug text-editor-text transition-[background-color,border-color,transform] hover:-translate-y-px hover:border-editor-text-muted/35 hover:bg-editor-control-hover disabled:cursor-not-allowed disabled:opacity-50"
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
    <div className="border-t border-editor-border bg-editor-panel/98 px-3 pt-2.5 pb-3 backdrop-blur-xl">
      <div className="mb-2 flex min-w-0 items-center">
        <SelectionContextPill />
      </div>
      <ComposerPrimitive.Root className="relative rounded-[1.15rem] border border-editor-border bg-editor-control shadow-[0_6px_24px_-16px_rgba(0,0,0,0.24)] transition-[border-color,box-shadow] focus-within:border-editor-text-muted/45 focus-within:shadow-[0_10px_30px_-18px_rgba(0,0,0,0.32)]">
        <ComposerPrimitive.Input
          aria-label="Describe a design"
          className="text-ui-body max-h-32 min-h-12 w-full resize-none bg-transparent px-3.5 pt-3 pb-10 text-editor-text outline-none placeholder:text-editor-text-muted disabled:cursor-not-allowed disabled:opacity-60"
          placeholder="Describe the design you want…"
          rows={1}
        />
        <div className="absolute right-2 bottom-2 flex items-center gap-1">
          <ThreadPrimitive.If running>
            <ComposerPrimitive.Cancel
              aria-label="Stop generating"
              className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-85"
            >
              <Square className="size-3 fill-current" />
            </ComposerPrimitive.Cancel>
          </ThreadPrimitive.If>
          <ThreadPrimitive.If running={false}>
            <ComposerPrimitive.Send
              aria-label="Send prompt"
              className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground transition-[opacity,transform] hover:scale-105 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <SendHorizontal className="size-3.5" />
            </ComposerPrimitive.Send>
          </ThreadPrimitive.If>
        </div>
      </ComposerPrimitive.Root>
      <div className="mt-2 flex items-center justify-between gap-2 px-1 text-[10px] text-editor-text-muted">
        <span className="flex items-center gap-1.5">
          <Wrench className="size-3" />
          Changes stay editable
        </span>
        <span>Enter to send · Shift+Enter for a new line</span>
      </div>
    </div>
  )
}

export function DesignerThread({
  approvalErrorVersion,
  error,
}: {
  approvalErrorVersion: number
  error: Error | null
}) {
  return (
    <ApprovalErrorVersionContext.Provider value={approvalErrorVersion}>
      <ThreadPrimitive.Root className="flex min-h-0 flex-1 flex-col">
        {error ? (
          <div className="text-ui-small mx-3 mt-3 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2 text-destructive">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span className="min-w-0 flex-1">{error.message}</span>
          </div>
        ) : null}
        <ThreadPrimitive.Viewport className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-2 [scrollbar-color:var(--editor-border)_transparent] [scrollbar-width:thin]">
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
    </ApprovalErrorVersionContext.Provider>
  )
}
