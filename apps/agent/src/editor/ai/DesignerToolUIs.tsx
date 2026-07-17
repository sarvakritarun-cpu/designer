import type { ToolCallMessagePartProps } from "@assistant-ui/react"
import {
  Check,
  CircleAlert,
  ExternalLink,
  FileSearch,
  ImageIcon,
  ImagePlus,
  LoaderCircle,
  Search,
} from "lucide-react"

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : undefined
}

function numberValue(value: unknown) {
  return typeof value === "number" ? value : undefined
}

function safeHttpsUrl(value: unknown) {
  const candidate = stringValue(value)
  if (!candidate) return undefined
  try {
    const url = new URL(candidate)
    return url.protocol === "https:" ? url.href : undefined
  } catch {
    return undefined
  }
}

function toolIsRunning(status: ToolCallMessagePartProps["status"]) {
  return status.type === "running" || status.type === "requires-action"
}

function ToolResultShell({
  children,
  failed,
  failedLabel,
  icon: Icon,
  label,
  running,
  tone,
}: {
  children?: React.ReactNode
  failed: boolean
  failedLabel: string
  icon: typeof Search
  label: string
  running: boolean
  tone: string
}) {
  return (
    <div className="my-1 rounded-editor-control">
      <div className="flex items-center gap-2 rounded-editor-control px-1 py-1.5">
        <span
          className={`grid size-6 shrink-0 place-items-center rounded-full ${tone}`}
        >
          <Icon className="size-3.5" />
        </span>
        <span
          className={`text-ui-small min-w-0 flex-1 truncate ${running ? "agent-shimmer" : failed ? "text-destructive" : "text-editor-text-muted"}`}
        >
          {failed ? failedLabel : label}
        </span>
        {running ? (
          <LoaderCircle className="size-3.5 animate-spin text-editor-text-muted" />
        ) : failed ? (
          <CircleAlert className="size-3.5 text-destructive" />
        ) : (
          <Check className="size-3.5 text-agent-export" />
        )}
      </div>
      {children ? <div className="mr-1 ml-8 pb-2">{children}</div> : null}
    </div>
  )
}

export function WebSearchToolUI({
  args,
  isError,
  result,
  status,
}: ToolCallMessagePartProps) {
  const running = toolIsRunning(status)
  const failed = Boolean(isError || status.type === "incomplete")
  const query = isRecord(args) ? stringValue(args.query) : undefined
  const rows =
    isRecord(result) && Array.isArray(result.results)
      ? result.results.filter(isRecord).slice(0, 5)
      : []

  return (
    <ToolResultShell
      icon={Search}
      failed={failed}
      failedLabel="Could not search the web"
      label={
        running
          ? `Searching${query ? ` for “${query}”` : ""}…`
          : `Found ${rows.length} web ${rows.length === 1 ? "source" : "sources"}`
      }
      running={running}
      tone="bg-agent-inspect/10 text-agent-inspect"
    >
      {rows.length ? (
        <div className="space-y-1.5">
          {rows.map((row, index) => {
            const url = safeHttpsUrl(row.url)
            if (!url) return null
            return (
              <a
                className="text-ui-small flex min-w-0 items-center gap-2 text-editor-text-muted hover:text-editor-text"
                href={url}
                key={`${url}-${index}`}
                rel="noreferrer"
                target="_blank"
              >
                <span className="min-w-0 flex-1 truncate">
                  {stringValue(row.title) ?? new URL(url).hostname}
                </span>
                <ExternalLink className="size-3 shrink-0" />
              </a>
            )
          })}
        </div>
      ) : null}
    </ToolResultShell>
  )
}

export function WebFetchToolUI({
  args,
  isError,
  result,
  status,
}: ToolCallMessagePartProps) {
  const running = toolIsRunning(status)
  const failed = Boolean(isError || status.type === "incomplete")
  const inputUrl = isRecord(args) ? safeHttpsUrl(args.url) : undefined
  const resultUrl = isRecord(result) ? safeHttpsUrl(result.url) : undefined
  const url = resultUrl ?? inputUrl

  return (
    <ToolResultShell
      icon={FileSearch}
      failed={failed}
      failedLabel="Could not read the reference page"
      label={
        running
          ? "Reading the reference page…"
          : `Read ${url ? new URL(url).hostname : "the reference page"}`
      }
      running={running}
      tone="bg-agent-inspect/10 text-agent-inspect"
    >
      {url ? (
        <a
          className="text-ui-small inline-flex items-center gap-1 text-agent-inspect hover:underline"
          href={url}
          rel="noreferrer"
          target="_blank"
        >
          Open source <ExternalLink className="size-3" />
        </a>
      ) : null}
    </ToolResultShell>
  )
}

export function ImageSearchToolUI({
  args,
  isError,
  result,
  status,
}: ToolCallMessagePartProps) {
  const running = toolIsRunning(status)
  const failed = Boolean(isError || status.type === "incomplete")
  const query = isRecord(args) ? stringValue(args.query) : undefined
  const rows =
    isRecord(result) && Array.isArray(result.results)
      ? result.results.filter(isRecord).slice(0, 6)
      : []

  return (
    <ToolResultShell
      icon={ImageIcon}
      failed={failed}
      failedLabel="Could not search for photos"
      label={
        running
          ? `Finding${query ? ` “${query}”` : ""} photos…`
          : `Reviewed ${rows.length} photo options`
      }
      running={running}
      tone="bg-agent-assets/10 text-agent-assets"
    >
      {rows.length ? (
        <div>
          <div className="grid grid-cols-3 gap-1.5">
            {rows.map((row, index) => {
              const thumbnailUrl = safeHttpsUrl(row.thumbnailUrl)
              const pageUrl = safeHttpsUrl(row.pageUrl)
              if (!thumbnailUrl || !pageUrl) return null
              return (
                <a
                  className="group/image relative aspect-square overflow-hidden rounded-editor-control bg-editor-control"
                  href={pageUrl}
                  key={`${pageUrl}-${index}`}
                  rel="noreferrer"
                  target="_blank"
                  title={stringValue(row.alt) ?? "Pexels photo"}
                >
                  <img
                    alt={stringValue(row.alt) ?? "Pexels search result"}
                    className="size-full object-cover transition-transform group-hover/image:scale-105"
                    loading="lazy"
                    src={thumbnailUrl}
                  />
                </a>
              )
            })}
          </div>
          <a
            className="mt-1.5 inline-flex items-center gap-1 text-ui-meta text-editor-text-muted hover:text-editor-text"
            href="https://www.pexels.com"
            rel="noreferrer"
            target="_blank"
          >
            Photos provided by Pexels <ExternalLink className="size-2.5" />
          </a>
        </div>
      ) : null}
    </ToolResultShell>
  )
}

export function ImportImageToolUI({
  isError,
  result,
  status,
}: ToolCallMessagePartProps) {
  const running = toolIsRunning(status)
  const failed = Boolean(isError || status.type === "incomplete")
  const asset = isRecord(result) && isRecord(result.asset) ? result.asset : null
  const width = asset ? numberValue(asset.width) : undefined
  const height = asset ? numberValue(asset.height) : undefined
  const source = asset && isRecord(asset.source) ? asset.source : null
  const pageUrl = source ? safeHttpsUrl(source.pageUrl) : undefined
  const photographer = source ? stringValue(source.photographer) : undefined

  return (
    <ToolResultShell
      icon={ImagePlus}
      failed={failed}
      failedLabel="Could not prepare the selected photo"
      label={
        running
          ? "Preparing the selected photo…"
          : `Prepared ${asset ? (stringValue(asset.name) ?? "photo") : "photo"}${width && height ? ` · ${width}×${height}` : ""}`
      }
      running={running}
      tone="bg-agent-assets/10 text-agent-assets"
    >
      {!running && pageUrl ? (
        <a
          className="inline-flex items-center gap-1 text-ui-meta text-editor-text-muted hover:text-editor-text"
          href={pageUrl}
          rel="noreferrer"
          target="_blank"
        >
          Photo by {photographer ?? "a Pexels contributor"} on Pexels
          <ExternalLink className="size-2.5" />
        </a>
      ) : null}
    </ToolResultShell>
  )
}

export function PlaceImageToolUI({
  isError,
  status,
}: ToolCallMessagePartProps) {
  const running = toolIsRunning(status)
  const failed = Boolean(isError || status.type === "incomplete")
  return (
    <ToolResultShell
      icon={ImagePlus}
      failed={failed}
      failedLabel="Could not place the image on canvas"
      label={
        running ? "Placing the image on canvas…" : "Placed image on canvas"
      }
      running={running}
      tone="bg-agent-edit/10 text-agent-edit"
    />
  )
}
