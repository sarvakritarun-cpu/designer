import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import type {
  Attachment,
  ReasoningMessagePartProps,
  ToolCallMessagePartProps,
} from "@assistant-ui/react"
import {
  ActionBarPrimitive,
  AttachmentPrimitive,
  ComposerPrimitive,
  groupPartByType,
  MessagePartPrimitive,
  MessagePrimitive,
  SuggestionPrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  unstable_defaultDirectiveFormatter,
  unstable_useSlashCommandAdapter,
} from "@assistant-ui/react"
import type {
  TextMessagePartComponent,
  Unstable_TriggerItem,
} from "@assistant-ui/react"
import { MarkdownTextPrimitive } from "@assistant-ui/react-markdown"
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
  LayoutTemplate,
  Megaphone,
  Palette,
  Paperclip,
  PenTool,
  SendHorizontal,
  ShieldCheck,
  ShieldX,
  Sparkles,
  Square,
  SlidersHorizontal,
  WandSparkles,
  X,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import {
  DESIGNER_MODEL_CATALOG,
  type DesignerModelId,
  type GraphicDesignFormatSelection,
  type GraphicDesignSkillId,
} from "@workspace/agent-contracts"
import remarkGfm from "remark-gfm"

import {
  getDesignerSkillIdFromDirectiveSegment,
  DESIGNER_SKILL_DIRECTIVE_TYPE,
} from "./designer-skill-directive"
import { useDesignerSkill } from "./DesignerSkillContext"
import {
  DESIGNER_SKILLS,
  getDesignerSkill,
  getDesignerSkillForPrompt,
} from "./designer-skills"
import { formatToolInputSummary } from "./tool-input-summary"
import {
  getEffectiveToolName,
  getToolActivityColorClass,
  getToolActivityPresentation,
  isSessionLimitContinuationTool,
} from "./tool-activity"
import { getToolProgressLabel } from "./tool-status"
import { DesignerContextDisplay } from "./DesignerContextDisplay"
import { DesignerFormatSelector } from "./DesignerFormatSelector"
import { DesignerModelSelector } from "./DesignerModelSelector"
import type { DesignerTokenUsage } from "./use-designer-eve-runtime"

const ApprovalErrorVersionContext = createContext(0)
const MARKDOWN_REMARK_PLUGINS = [remarkGfm]
const ASSISTANT_PART_GROUPING = groupPartByType({
  reasoning: ["group-activity"],
  "tool-call": ["group-activity"],
  "standalone-tool-call": [],
})

const DESIGNER_SKILL_ICONS: Record<GraphicDesignSkillId, LucideIcon> = {
  "brand-application": Palette,
  "design-refinement": SlidersHorizontal,
  "logo-design": PenTool,
  "marketing-creative": Megaphone,
  "social-post": LayoutTemplate,
  "youtube-thumbnail": Sparkles,
}

function attachmentPreviewSource(attachment: Attachment) {
  for (const part of attachment.content ?? []) {
    if (part.type === "image") return part.image
    if (part.type === "file" && part.mimeType.startsWith("image/")) {
      return part.data
    }
  }
  return undefined
}

function ImageAttachment({
  attachment,
  removable = false,
}: {
  attachment: Attachment
  removable?: boolean
}) {
  const source = attachmentPreviewSource(attachment)
  const progress =
    attachment.status.type === "running" ? attachment.status.progress : null
  const failed = attachment.status.type === "incomplete"

  return (
    <AttachmentPrimitive.Root className="group/attachment relative w-20 shrink-0 overflow-hidden rounded-editor-control border border-editor-border bg-editor-control">
      <div className="aspect-square overflow-hidden">
        {source ? (
          <img
            alt={attachment.name}
            className="size-full object-cover"
            src={source}
          />
        ) : attachment.file ? (
          <LocalFilePreview file={attachment.file} name={attachment.name} />
        ) : (
          <span className="grid size-full place-items-center text-editor-text-muted">
            <Paperclip className="size-4" />
          </span>
        )}
      </div>
      <div className="truncate border-t border-editor-border px-1.5 py-1 text-ui-meta text-editor-text-muted">
        {failed ? "Upload failed" : attachment.name}
      </div>
      {progress !== null ? (
        <span
          aria-label={`Uploading ${Math.round(progress * 100)}%`}
          className="absolute right-0 bottom-0 left-0 h-0.5 bg-editor-border"
          role="progressbar"
        >
          <span
            className="bg-agent-assets block h-full transition-[width]"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </span>
      ) : null}
      {removable ? (
        <AttachmentPrimitive.Remove asChild>
          <button
            aria-label={`Remove ${attachment.name}`}
            className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-black/65 text-white opacity-0 transition-opacity group-hover/attachment:opacity-100 focus-visible:opacity-100"
            title="Remove image"
            type="button"
          >
            <X className="size-3" />
          </button>
        </AttachmentPrimitive.Remove>
      ) : null}
    </AttachmentPrimitive.Root>
  )
}

function LocalFilePreview({ file, name }: { file: File; name: string }) {
  const [source] = useState(() => URL.createObjectURL(file))

  useEffect(() => () => URL.revokeObjectURL(source), [source])

  return <img alt={name} className="size-full object-cover" src={source} />
}

export function ActivityGroup({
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
  // Use the turn status only for the initial state. Streaming part transitions
  // must not override the user's disclosure choice.
  const [open, setOpen] = useState(running)

  return (
    <details
      className="group/activity my-2 overflow-hidden rounded-editor-section border border-editor-border bg-editor-surface/65"
      onToggle={(event) => setOpen(event.currentTarget.open)}
      open={open}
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
    return <Check className="size-3.5 text-agent-export" />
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
      <div className="mb-1 text-ui-meta font-medium text-editor-text-muted uppercase">
        {getEffectiveToolName(toolName, args)}
      </div>
      <pre className="max-h-40 overflow-auto font-mono text-ui-meta leading-relaxed whitespace-pre-wrap text-editor-text-muted">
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
  toolName,
}: Pick<ToolCallMessagePartProps, "approval" | "args" | "toolName"> & {
  failed: boolean
  pendingDecision: PendingApprovalDecision | null
  respond: (approved: boolean) => void
  status: ToolCallMessagePartProps["status"]
}) {
  const presentation = getToolActivityPresentation(toolName, args)
  const runtimeContinuation = isSessionLimitContinuationTool(toolName, args)
  const approvalApproved =
    approval?.approved === true || pendingDecision?.approved === true
  const approvalDenied =
    approval?.approved === false || pendingDecision?.approved === false
  const approvalPending =
    approval?.approved === undefined &&
    approval?.resolution === undefined &&
    pendingDecision === null
  const running = status.type === "running"
  const complete = status.type === "complete"
  const title = approvalPending
    ? runtimeContinuation
      ? "Continue this AI session"
      : "Review this canvas action"
    : approvalDenied
      ? runtimeContinuation
        ? "AI session stopped"
        : "Canvas action denied"
      : failed
        ? `Could not finish ${presentation.runningLabel.toLowerCase()}`
        : running
          ? presentation.runningLabel
          : complete
            ? presentation.completeLabel
            : runtimeContinuation
              ? "AI session continuation approved"
              : "Canvas action approved"

  return (
    <div className="my-2 ml-0.5 rounded-editor-section border border-agent-review/35 bg-agent-review/6 p-3">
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
              {runtimeContinuation
                ? "Designer AI reached its configured session budget. Continue only if you want it to keep working."
                : `${presentation.runningLabel}. Approve only if this matches what you asked Designer AI to do.`}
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
                className="h-7 rounded-full bg-editor-text px-3 text-ui-control font-medium text-editor-panel transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => respond(true)}
                type="button"
              >
                Allow
              </button>
              <button
                className="h-7 rounded-full border border-editor-border bg-editor-panel px-3 text-ui-control font-medium text-editor-text transition-colors hover:bg-editor-control-hover disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => respond(false)}
                type="button"
              >
                Deny
              </button>
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-1.5 text-ui-control text-editor-text-muted">
              {approvalApproved ? (
                <ShieldCheck className="size-3.5 text-agent-export" />
              ) : (
                <ShieldX className="size-3.5" />
              )}
              {approvalApproved
                ? runtimeContinuation
                  ? "Continuation approved"
                  : "Approved"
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
  const effectivePendingDecision =
    pendingDecision?.errorVersion === approvalErrorVersion
      ? pendingDecision
      : null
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
        pendingDecision={effectivePendingDecision}
        respond={submitApproval}
        status={status}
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
      <div className="text-ui-body flex max-w-[88%] flex-col gap-2 rounded-editor-section rounded-br-editor-control border border-editor-border bg-editor-control-active px-3.5 py-2.5 text-editor-text">
        <MessagePrimitive.Attachments>
          {({ attachment }) => <ImageAttachment attachment={attachment} />}
        </MessagePrimitive.Attachments>
        <MessagePrimitive.Parts components={{ Text: DesignerDirectiveText }} />
      </div>
    </MessagePrimitive.Root>
  )
}

export const DesignerDirectiveText: TextMessagePartComponent = ({ text }) => {
  const segments = unstable_defaultDirectiveFormatter.parse(text)

  return (
    <span className="whitespace-pre-wrap">
      {segments.map((segment, index) => {
        if (segment.kind === "text") return segment.text

        const skillId = getDesignerSkillIdFromDirectiveSegment(segment)
        const skill = skillId ? getDesignerSkill(skillId) : null
        if (!skill) {
          return (
            <span key={`${segment.type}-${segment.id}-${index}`}>
              {unstable_defaultDirectiveFormatter.serialize({
                id: segment.id,
                label: segment.label,
                type: segment.type,
              })}
            </span>
          )
        }

        const Icon = DESIGNER_SKILL_ICONS[skill.id]
        return (
          <span
            aria-label={`Design skill: ${skill.title}`}
            className="mr-1 inline-flex h-6 items-center gap-1.5 rounded-full border border-editor-border bg-editor-control px-2 align-middle text-ui-meta font-medium whitespace-nowrap text-editor-text"
            data-directive-id={skill.id}
            data-directive-type={DESIGNER_SKILL_DIRECTIVE_TYPE}
            data-slot="designer-skill-chip"
            key={`${segment.type}-${segment.id}-${index}`}
          >
            <Icon className="size-3 text-editor-text-muted" />
            {skill.title}
          </span>
        )
      })}
    </span>
  )
}

export function AssistantTextPart() {
  return (
    <div className="min-w-0">
      <MarkdownTextPrimitive
        className="break-words [&_a]:text-agent-inspect [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-editor-border [&_blockquote]:pl-3 [&_blockquote]:text-editor-text-muted [&_code]:rounded-editor-control [&_code]:bg-editor-control [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:font-semibold [&_hr]:my-4 [&_hr]:border-editor-border [&_li]:pl-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_p]:my-0 [&_p:not(:first-child)]:mt-3 [&_pre]:my-3 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-editor-section [&_pre]:border [&_pre]:border-editor-border [&_pre]:bg-editor-control [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_strong]:font-semibold [&_strong]:text-editor-text [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-editor-border [&_td]:p-2 [&_th]:border [&_th]:border-editor-border [&_th]:bg-editor-control [&_th]:p-2 [&_th]:text-left [&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5"
        remarkPlugins={MARKDOWN_REMARK_PLUGINS}
      />
      <MessagePartPrimitive.InProgress>
        <span className="ml-1 inline-block size-1.5 animate-pulse rounded-full bg-editor-text-muted align-middle" />
      </MessagePartPrimitive.InProgress>
    </div>
  )
}

function AssistantMessage() {
  const messageStatus = useAuiState((state) => state.message.status)
  const running =
    messageStatus?.type === "running" ||
    messageStatus?.type === "requires-action"
  const waitingForApproval = messageStatus?.type === "requires-action"

  return (
    <MessagePrimitive.Root className="px-4 py-3">
      <div className="text-ui-body min-w-0 leading-relaxed text-editor-text">
        <MessagePrimitive.GroupedParts
          groupBy={ASSISTANT_PART_GROUPING}
          indicator="empty"
        >
          {({ part, children }) => {
            switch (part.type) {
              case "group-activity":
                return (
                  <ActivityGroup
                    running={running}
                    stepCount={part.indices.length}
                    waitingForApproval={waitingForApproval}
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
    </MessagePrimitive.Root>
  )
}

function EmptyThread() {
  return (
    <ThreadPrimitive.Empty>
      <div className="flex min-h-full flex-col justify-center px-6 py-8">
        <h2 className="text-lg font-semibold text-editor-text">
          What should we design?
        </h2>
        <p className="text-ui-small mt-1 max-w-72 leading-relaxed text-editor-text-muted">
          Describe the result you want. Designer AI will build it directly on
          your editable canvas.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <ThreadPrimitive.Suggestions
            components={{ Suggestion: DesignerSkillSuggestion }}
          />
        </div>
      </div>
    </ThreadPrimitive.Empty>
  )
}

export function DesignerSkillSuggestion() {
  const prompt = useAuiState((state) => state.suggestion.prompt)
  const skill = getDesignerSkillForPrompt(prompt)
  const { setSelectedSkillId } = useDesignerSkill()

  if (!skill) return null
  const Icon = DESIGNER_SKILL_ICONS[skill.id]

  return (
    <SuggestionPrimitive.Trigger
      className="group/skill min-h-24 rounded-editor-section border border-editor-border bg-editor-surface/55 p-3 text-left transition-colors hover:bg-editor-control-hover focus-visible:ring-2 focus-visible:ring-editor-focus focus-visible:outline-none"
      onClick={() => setSelectedSkillId(skill.id)}
    >
      <span className="mb-2 grid size-7 place-items-center rounded-full bg-editor-control text-editor-text-muted">
        <Icon className="size-3.5" />
      </span>
      <SuggestionPrimitive.Title className="block text-ui-control font-medium text-editor-text" />
      <SuggestionPrimitive.Description className="mt-1 line-clamp-2 block text-ui-meta leading-relaxed text-editor-text-muted" />
    </SuggestionPrimitive.Trigger>
  )
}

function DesignerSkillPopover() {
  const { setSelectedSkillId } = useDesignerSkill()
  const slash = unstable_useSlashCommandAdapter({
    commands: [
      {
        description: "Let Designer choose the best playbook for this request",
        execute: () => setSelectedSkillId(null),
        icon: "auto",
        id: "auto",
        label: "Auto-select skill",
      },
      ...DESIGNER_SKILLS.map((skill) => ({
        description: skill.description,
        execute: () => setSelectedSkillId(skill.id),
        icon: skill.id,
        id: skill.id,
        label: skill.title,
      })),
    ],
    removeOnExecute: true,
  })

  return (
    <ComposerPrimitive.Unstable_TriggerPopover
      adapter={slash.adapter}
      aria-label="Design skills"
      char="/"
      className="absolute right-0 bottom-[calc(100%+0.5rem)] left-0 z-20 max-h-80 overflow-y-auto rounded-editor-section border border-editor-border bg-editor-panel p-1.5 shadow-editor-popover"
    >
      <ComposerPrimitive.Unstable_TriggerPopover.Action {...slash.action} />
      <ComposerPrimitive.Unstable_TriggerPopoverItems>
        {(items) =>
          items.map((item, index) => (
            <DesignerSkillPopoverItem index={index} item={item} key={item.id} />
          ))
        }
      </ComposerPrimitive.Unstable_TriggerPopoverItems>
    </ComposerPrimitive.Unstable_TriggerPopover>
  )
}

function DesignerSkillPopoverItem({
  index,
  item,
}: {
  index: number
  item: Unstable_TriggerItem
}) {
  const itemRef = useRef<HTMLButtonElement>(null)
  const skill =
    item.id === "auto"
      ? null
      : getDesignerSkill(item.id as GraphicDesignSkillId)
  const Icon = skill ? DESIGNER_SKILL_ICONS[skill.id] : WandSparkles

  useEffect(() => {
    const itemElement = itemRef.current
    if (!itemElement || typeof MutationObserver === "undefined") return

    const keepHighlightedItemVisible = () => {
      if (itemElement.hasAttribute("data-highlighted")) {
        itemElement.scrollIntoView?.({ block: "nearest" })
      }
    }
    const observer = new MutationObserver(keepHighlightedItemVisible)
    observer.observe(itemElement, {
      attributeFilter: ["data-highlighted"],
      attributes: true,
    })
    keepHighlightedItemVisible()

    return () => observer.disconnect()
  }, [])

  return (
    <ComposerPrimitive.Unstable_TriggerPopoverItem
      className="group/skill-option flex w-full items-center gap-2.5 rounded-editor-control px-2.5 py-2 text-left transition-colors hover:bg-editor-control-hover aria-selected:bg-editor-control-active data-[highlighted]:bg-editor-control-active"
      index={index}
      item={item}
      ref={itemRef}
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-editor-control text-editor-text-muted transition-colors group-aria-selected/skill-option:bg-editor-panel group-aria-selected/skill-option:text-editor-text group-data-[highlighted]/skill-option:bg-editor-panel group-data-[highlighted]/skill-option:text-editor-text">
        <Icon className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-ui-control font-medium text-editor-text">
          {item.label}
        </span>
        {item.description ? (
          <span className="block truncate text-ui-meta text-editor-text-muted">
            {item.description}
          </span>
        ) : null}
      </span>
      <Check className="size-3.5 shrink-0 text-editor-text-muted opacity-0 transition-opacity group-aria-selected/skill-option:opacity-100 group-data-[highlighted]/skill-option:opacity-100" />
    </ComposerPrimitive.Unstable_TriggerPopoverItem>
  )
}

function SelectedDesignerSkill() {
  const { selectedSkillId, setSelectedSkillId } = useDesignerSkill()
  if (!selectedSkillId) return null

  const skill = getDesignerSkill(selectedSkillId)
  if (!skill) return null
  const Icon = DESIGNER_SKILL_ICONS[skill.id]

  return (
    <div className="px-2 pt-2">
      <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-editor-border bg-editor-panel px-2 text-ui-meta text-editor-text">
        <Icon className="size-3 text-editor-text-muted" />
        {skill.title}
        <button
          aria-label={`Clear ${skill.title} skill`}
          className="grid size-4 place-items-center rounded-full text-editor-text-muted hover:bg-editor-control-hover hover:text-editor-text"
          onClick={() => setSelectedSkillId(null)}
          title="Return to automatic skill selection"
          type="button"
        >
          <X className="size-2.5" />
        </button>
      </span>
    </div>
  )
}

function OpenSkillPickerButton() {
  const aui = useAui()

  const openSkillPicker = () => {
    aui.composer().setText("/")
    window.requestAnimationFrame(() => {
      document
        .querySelector<HTMLTextAreaElement>(
          "textarea[aria-label='Describe a design']"
        )
        ?.focus({ preventScroll: true })
    })
  }

  return (
    <button
      aria-label="Choose a design skill"
      className="flex size-7 items-center justify-center rounded-full text-editor-text-muted transition-colors hover:bg-editor-control-active hover:text-editor-text disabled:cursor-not-allowed disabled:opacity-35"
      onClick={openSkillPicker}
      title="Choose a design skill (type /)"
      type="button"
    >
      <WandSparkles className="size-3.5" />
    </button>
  )
}

function Composer({
  onFormatChange,
  onModelChange,
  selectedFormat,
  selectedModelId,
  tokenUsage,
}: {
  onFormatChange: (format: GraphicDesignFormatSelection) => void
  onModelChange: (modelId: DesignerModelId) => void
  selectedFormat: GraphicDesignFormatSelection
  selectedModelId: DesignerModelId
  tokenUsage: DesignerTokenUsage | undefined
}) {
  const running = useAuiState((state) => state.thread.isRunning)
  const selectedModel = DESIGNER_MODEL_CATALOG.find(
    (model) => model.id === selectedModelId
  )

  return (
    <div className="bg-editor-panel/98 p-3 backdrop-blur-xl">
      <ComposerPrimitive.Root className="relative rounded-editor-section border-[0.5px] border-editor-border/60 bg-editor-control transition-colors focus-within:bg-editor-control-hover">
        <ComposerPrimitive.Unstable_TriggerPopoverRoot>
          <ComposerPrimitive.Attachments>
            {({ attachment }) => (
              <div className="inline-flex pt-2 pl-2 align-top">
                <ImageAttachment attachment={attachment} removable />
              </div>
            )}
          </ComposerPrimitive.Attachments>
          <SelectedDesignerSkill />
          <ComposerPrimitive.Input
            aria-label="Describe a design"
            className="text-ui-body max-h-32 min-h-12 w-full resize-none bg-transparent px-3.5 pt-3 pb-10 text-editor-text outline-none placeholder:text-editor-text-muted disabled:cursor-not-allowed disabled:opacity-60"
            placeholder="Describe the design you want…"
            rows={1}
          />
          <DesignerSkillPopover />
        </ComposerPrimitive.Unstable_TriggerPopoverRoot>
        <div className="absolute bottom-2 left-2 flex items-center gap-1">
          <OpenSkillPickerButton />
          <ComposerPrimitive.AddAttachment asChild>
            <button
              aria-label="Attach images"
              className="flex size-7 items-center justify-center rounded-full text-editor-text-muted transition-colors hover:bg-editor-control-active hover:text-editor-text disabled:cursor-not-allowed disabled:opacity-35"
              title="Attach images"
              type="button"
            >
              <Paperclip className="size-3.5" />
            </button>
          </ComposerPrimitive.AddAttachment>
          <DesignerModelSelector
            disabled={running}
            onValueChange={onModelChange}
            value={selectedModelId}
          />
          <DesignerFormatSelector
            disabled={running}
            onValueChange={onFormatChange}
            value={selectedFormat}
          />
        </div>
        <div className="absolute right-2 bottom-2 flex items-center gap-1">
          <DesignerContextDisplay
            contextWindowTokens={
              selectedModel?.contextWindowTokens ?? 1_000_000
            }
            usage={tokenUsage}
          />
          <ThreadPrimitive.If running>
            <ComposerPrimitive.Cancel
              aria-label="Stop generating"
              className="flex size-7 items-center justify-center rounded-full bg-editor-text text-editor-panel transition-opacity hover:opacity-85"
            >
              <Square className="size-3 fill-current" />
            </ComposerPrimitive.Cancel>
          </ThreadPrimitive.If>
          <ThreadPrimitive.If running={false}>
            <ComposerPrimitive.Send
              aria-label="Send prompt"
              className="flex size-7 items-center justify-center rounded-full bg-editor-text text-editor-panel transition-[opacity,transform] hover:scale-105 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <SendHorizontal className="size-3.5" />
            </ComposerPrimitive.Send>
          </ThreadPrimitive.If>
        </div>
      </ComposerPrimitive.Root>
    </div>
  )
}

export function DesignerThread({
  approvalErrorVersion,
  error,
  onFormatChange,
  onModelChange,
  selectedFormat,
  selectedModelId,
  tokenUsage,
}: {
  approvalErrorVersion: number
  error: Error | null
  onFormatChange: (format: GraphicDesignFormatSelection) => void
  onModelChange: (modelId: DesignerModelId) => void
  selectedFormat: GraphicDesignFormatSelection
  selectedModelId: DesignerModelId
  tokenUsage: DesignerTokenUsage | undefined
}) {
  return (
    <ApprovalErrorVersionContext.Provider value={approvalErrorVersion}>
      <ThreadPrimitive.Root className="flex min-h-0 flex-1 flex-col">
        {error ? (
          <div className="text-ui-small mx-3 mt-3 flex items-start gap-2 rounded-editor-control border border-destructive/30 bg-destructive/10 p-2 text-destructive">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span className="min-w-0 flex-1">{error.message}</span>
          </div>
        ) : null}
        <ThreadPrimitive.Viewport className="min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-color:var(--editor-border)_transparent] overflow-y-auto overscroll-contain py-2">
          <EmptyThread />
          <ThreadPrimitive.Messages
            components={{
              UserMessage,
              AssistantMessage,
            }}
          />
          <ThreadPrimitive.ScrollToBottom
            aria-label="Scroll to latest message"
            className="sticky bottom-2 mx-auto flex size-7 items-center justify-center rounded-full border border-editor-border bg-editor-panel text-editor-text-muted shadow-button-inset hover:text-editor-text disabled:hidden"
          >
            <ArrowDown className="size-3.5" />
          </ThreadPrimitive.ScrollToBottom>
        </ThreadPrimitive.Viewport>
        <Composer
          onFormatChange={onFormatChange}
          onModelChange={onModelChange}
          selectedFormat={selectedFormat}
          selectedModelId={selectedModelId}
          tokenUsage={tokenUsage}
        />
      </ThreadPrimitive.Root>
    </ApprovalErrorVersionContext.Provider>
  )
}
