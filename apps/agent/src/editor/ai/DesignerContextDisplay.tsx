"use client"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"

import type { DesignerTokenUsage } from "./use-designer-eve-runtime"

const RING_SIZE = 18
const RING_STROKE = 2.5
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

function formatTokens(tokens: number) {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1).replace(/\.0$/, "")}k`
  }
  return String(tokens)
}

function ringColor(percent: number) {
  if (percent > 85) return "stroke-destructive"
  if (percent >= 65) return "stroke-agent-review"
  return "stroke-foreground"
}

export function DesignerContextDisplay({
  contextWindowTokens,
  usage,
}: {
  contextWindowTokens: number
  usage: DesignerTokenUsage | undefined
}) {
  const totalTokens = usage?.totalTokens ?? 0
  const percent = Math.min((totalTokens / contextWindowTokens) * 100, 100)
  const roundedPercent = Math.round(percent)

  return (
    <Tooltip withProvider={false}>
      <TooltipTrigger
        render={
          <button
            aria-label={`Context usage ${roundedPercent}%`}
            className="flex h-7 items-center gap-1 rounded-full px-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            type="button"
          >
            <svg
              aria-hidden="true"
              className="-rotate-90"
              height={RING_SIZE}
              viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
              width={RING_SIZE}
            >
              <circle
                className="stroke-border"
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                fill="none"
                r={RING_RADIUS}
                strokeWidth={RING_STROKE}
              />
              <circle
                className={`transition-[stroke-dashoffset,stroke] ${ringColor(percent)}`}
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                fill="none"
                r={RING_RADIUS}
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={
                  RING_CIRCUMFERENCE - (percent / 100) * RING_CIRCUMFERENCE
                }
                strokeLinecap="round"
                strokeWidth={RING_STROKE}
              />
            </svg>
            <span className="font-mono tabular-nums">{roundedPercent}%</span>
          </button>
        }
      />
      <TooltipContent className="w-56" size="rich">
        <div className="space-y-2">
          <div className="flex justify-between gap-3 font-medium">
            <span>Context usage</span>
            <span className="tabular-nums">
              {formatTokens(totalTokens)} of {formatTokens(contextWindowTokens)}
            </span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-default-foreground/20">
            <div
              className={`h-full rounded-full transition-[width] ${
                percent > 85
                  ? "bg-destructive"
                  : percent >= 65
                    ? "bg-agent-review"
                    : "bg-default-foreground"
              }`}
              style={{ width: `${percent}%` }}
            />
          </div>
          {usage ? (
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 opacity-70">
              {usage.inputTokens !== undefined ? (
                <>
                  <dt>Input</dt>
                  <dd className="tabular-nums">
                    {formatTokens(usage.inputTokens)}
                  </dd>
                </>
              ) : null}
              {usage.cachedInputTokens !== undefined ? (
                <>
                  <dt>Cached input</dt>
                  <dd className="tabular-nums">
                    {formatTokens(usage.cachedInputTokens)}
                  </dd>
                </>
              ) : null}
              {usage.outputTokens !== undefined ? (
                <>
                  <dt>Output</dt>
                  <dd className="tabular-nums">
                    {formatTokens(usage.outputTokens)}
                  </dd>
                </>
              ) : null}
            </dl>
          ) : null}
        </div>
      </TooltipContent>
    </Tooltip>
  )
}
