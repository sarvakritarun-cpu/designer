"use client"

import { Tooltip } from "@workspace/ui/components/tooltip"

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
  return "stroke-editor-text"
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
    <Tooltip
      className="w-56 p-3 whitespace-normal"
      content={
        <div className="space-y-2 text-ui-meta font-normal">
          <div className="flex justify-between gap-3 font-medium">
            <span>Context usage</span>
            <span className="tabular-nums">
              {formatTokens(totalTokens)} of {formatTokens(contextWindowTokens)}
            </span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-editor-control-active">
            <div
              className={`h-full rounded-full transition-[width] ${
                percent > 85
                  ? "bg-destructive"
                  : percent >= 65
                    ? "bg-agent-review"
                    : "bg-editor-text"
              }`}
              style={{ width: `${percent}%` }}
            />
          </div>
          {usage ? (
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-editor-text-muted">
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
      }
    >
      <button
        aria-label={`Context usage ${roundedPercent}%`}
        className="flex h-7 items-center gap-1 rounded-full px-1.5 text-ui-meta text-editor-text-muted transition-colors hover:bg-editor-control-active hover:text-editor-text"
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
            className="stroke-editor-border"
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
    </Tooltip>
  )
}
