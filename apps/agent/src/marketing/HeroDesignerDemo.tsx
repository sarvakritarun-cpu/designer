"use client"

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import Image from "next/image"
import { fontManager } from "@open-pencil/core/text"
import {
  BadgePercent,
  Check,
  CirclePause,
  Images,
  LayoutPanelTop,
  LoaderCircle,
  ScanSearch,
  Sparkles,
  SwatchBook,
} from "lucide-react"

import {
  OpenPencilProvider,
  useEditorShortcuts,
  type Editor,
} from "@workspace/open-pencil-react"
import { TooltipProvider } from "@workspace/ui/components/tooltip"

import { ThemeProvider } from "@/components/theme-provider"
import { EditorShell } from "@/editor/EditorShell"
import { CanvasSkeleton } from "@/editor/canvas/EditorCanvas"
import { createAppEditor, setEditorDocumentTitle } from "@/editor/create-editor"
import { useAIGeneration } from "@/editor/ai/AIGenerationContext"

import {
  NIKE_ACTIVITY_DEFINITIONS,
  NIKE_DEMO_ASSETS,
  NIKE_DEMO_PROMPT,
  nikeActivityState,
  runNikeCampaignDemo,
  shouldShowNikePlanner,
  type NikeDemoStage,
} from "./HeroNikeCampaign"

const ACTIVITY_ICONS = {
  branding: SwatchBook,
  planning: ScanSearch,
  "post-one": BadgePercent,
  "post-two": Images,
  reviewing: Sparkles,
  structure: LayoutPanelTop,
} satisfies Partial<Record<NikeDemoStage, typeof ScanSearch>>

function EmbeddedShortcuts() {
  useEditorShortcuts()
  return null
}

function HeroDemoController({
  editor,
  onPlannerItemCountChange,
  onPromptLengthChange,
  onStageChange,
  paused,
}: {
  editor: Editor
  onPlannerItemCountChange: (count: number) => void
  onPromptLengthChange: (length: number) => void
  onStageChange: (stage: NikeDemoStage) => void
  paused: boolean
}) {
  const {
    cancel: cancelGeneration,
    complete: completeGeneration,
    fail: failGeneration,
    setActiveTool,
    start: startGeneration,
  } = useAIGeneration()

  useEffect(() => {
    if (paused) {
      cancelGeneration()
      onStageChange("paused")
      return
    }

    const controller = new AbortController()
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    void runNikeCampaignDemo({
      completeGeneration,
      editor,
      onPlannerItemCountChange,
      onPromptLengthChange,
      onStageChange,
      reducedMotion,
      setActiveTool,
      signal: controller.signal,
      startGeneration,
    }).catch((error) => {
      if (!controller.signal.aborted) {
        console.error("Nike campaign demo failed", error)
        failGeneration(
          error instanceof Error ? error : new Error("Nike demo failed.")
        )
      }
    })

    return () => controller.abort("hero-demo-cleanup")
  }, [
    cancelGeneration,
    completeGeneration,
    editor,
    failGeneration,
    onPlannerItemCountChange,
    onPromptLengthChange,
    onStageChange,
    paused,
    setActiveTool,
    startGeneration,
  ])

  return null
}

function PromptAttachments() {
  return (
    <div
      aria-label="Prompt attachments"
      className="mt-2.5 grid grid-cols-3 gap-1.5"
    >
      {NIKE_DEMO_ASSETS.map((asset, index) => (
        <div
          className="min-w-0 rounded-lg border border-editor-border bg-editor-panel p-1"
          key={asset.src}
          title={asset.label}
        >
          <div className="relative h-10 overflow-hidden rounded-md bg-[#f0efe9]">
            <Image
              alt={asset.label}
              className={`object-contain ${index === 2 ? "p-2" : "p-0.5"}`}
              fill
              sizes="72px"
              src={asset.src}
              unoptimized={index === 2}
            />
          </div>
          <p className="mt-1 truncate text-[0.48rem] leading-none text-editor-text-muted">
            {index === 2 ? "Logo" : `Shoe ${index + 1}`}
          </p>
        </div>
      ))}
    </div>
  )
}

function HeroAgentPanel({
  plannerItemCount,
  progressStage,
  promptLength,
  stage,
}: {
  plannerItemCount: number
  progressStage: NikeDemoStage
  promptLength: number
  stage: NikeDemoStage
}) {
  const paused = stage === "paused"
  const running = !["complete", "paused"].includes(stage)
  const promptVisible = stage !== "waiting" || promptLength > 0
  const plannerVisible = shouldShowNikePlanner({
    plannerItemCount,
    progressStage,
  })

  return (
    <aside
      aria-label="AI design demo"
      className="relative flex min-h-[31rem] flex-col overflow-hidden rounded-xl border border-editor-border bg-editor-panel text-editor-text shadow-editor-panel lg:min-h-0"
    >
      <div className="flex h-14 shrink-0 items-center border-b border-editor-border px-4">
        <span className="grid size-8 place-items-center">
          <Image
            alt="Claude"
            className="size-7"
            height={28}
            priority
            src="/claude-ai-symbol.svg"
            width={28}
          />
        </span>
        <span
          className={`ml-auto size-2 rounded-full ${
            running ? "animate-pulse bg-[#ed6a43]" : "bg-emerald-500"
          }`}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
        {promptVisible ? (
          <div className="ml-auto max-w-[94%] animate-in rounded-2xl rounded-br-sm bg-editor-surface px-3.5 py-3 text-[0.7rem] leading-[1.15rem] duration-300 fade-in slide-in-from-bottom-2">
            <span>{NIKE_DEMO_PROMPT.slice(0, promptLength)}</span>
            {stage === "typing" ? (
              <span className="ml-0.5 inline-block h-3 w-px animate-pulse bg-editor-text" />
            ) : null}
            <PromptAttachments />
          </div>
        ) : (
          <div className="grid flex-1 place-items-center">
            <p className="text-[0.68rem] text-editor-text-muted">
              Waiting for a creative brief…
            </p>
          </div>
        )}

        {stage === "submitted" ? (
          <div className="flex animate-in items-center gap-2 px-1 text-[0.62rem] text-editor-text-muted duration-200 fade-in">
            <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
            Brief received
          </div>
        ) : null}

        {plannerVisible ? (
          <div className="animate-in rounded-2xl border border-editor-border bg-editor-surface p-3 duration-300 fade-in slide-in-from-bottom-3">
            <div className="mb-2.5 flex items-center gap-2">
              {stage === "complete" ? (
                <Check className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : paused ? (
                <CirclePause className="size-3.5 text-[#ed6a43]" />
              ) : (
                <LoaderCircle className="size-3.5 animate-spin text-[#ed6a43]" />
              )}
              <p className="text-[0.68rem] font-semibold">
                {stage === "complete"
                  ? "Two editable posts created"
                  : paused
                    ? "You took control of the canvas"
                    : "Building your Nike campaign…"}
              </p>
            </div>

            <div className="space-y-1">
              {NIKE_ACTIVITY_DEFINITIONS.slice(0, plannerItemCount).map(
                (activity) => {
                  const state = nikeActivityState({
                    activityStage: activity.stage,
                    paused,
                    progressStage,
                  })
                  const ActivityIcon =
                    ACTIVITY_ICONS[activity.stage] ?? Sparkles

                  return (
                    <div
                      className={`flex min-h-8 animate-in items-center gap-2 rounded-lg px-2 text-[0.62rem] transition-colors duration-200 fade-in slide-in-from-left-2 ${
                        state === "active"
                          ? "bg-editor-panel text-editor-text shadow-editor-panel"
                          : "text-editor-text-muted"
                      }`}
                      key={activity.stage}
                    >
                      <span
                        className={`grid size-5 place-items-center rounded-md ${
                          state === "complete"
                            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                            : state === "active"
                              ? "bg-[#ed6a43]/10 text-[#ed6a43] dark:bg-[#ed6a43]/15 dark:text-[#ff8b66]"
                              : "bg-editor-control text-editor-text-muted"
                        }`}
                      >
                        {state === "complete" ? (
                          <Check className="size-3" />
                        ) : state === "active" ? (
                          <LoaderCircle className="size-3 animate-spin" />
                        ) : (
                          <ActivityIcon className="size-3" />
                        )}
                      </span>
                      <span
                        className={state === "active" ? "agent-shimmer" : ""}
                      >
                        {activity.label}
                      </span>
                    </div>
                  )
                }
              )}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  )
}

function HeroEditorSession({
  onPlannerItemCountChange,
  onPromptLengthChange,
  onStageChange,
  paused,
}: {
  onPlannerItemCountChange: (count: number) => void
  onPromptLengthChange: (length: number) => void
  onStageChange: (stage: NikeDemoStage) => void
  paused: boolean
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [documentTitle, setDocumentTitle] = useState("Nike BOGO Campaign")

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return

    fontManager.setDownloadedFontCache(null)
    const nextEditor = createAppEditor(undefined, undefined, () => {
      const bounds = host.getBoundingClientRect()
      return {
        height: Math.max(1, bounds.height),
        width: Math.max(1, bounds.width),
      }
    })
    setEditorDocumentTitle(nextEditor, "Nike BOGO Campaign")
    setEditor(nextEditor)
  }, [])

  return (
    <div
      className="relative min-h-[31rem] overflow-hidden rounded-xl border border-editor-border bg-editor-canvas shadow-[0_1px_0_rgba(28,28,28,0.03)] lg:min-h-0"
      data-testid="hero-editor-demo"
      onKeyDownCapture={() => onStageChange("paused")}
      onPointerDownCapture={() => onStageChange("paused")}
      ref={hostRef}
    >
      {editor ? (
        <OpenPencilProvider editor={editor}>
          <EmbeddedShortcuts />
          <EditorShell
            density="compact"
            documentTitle={documentTitle}
            editor={editor}
            mode="embedded"
            onDocumentTitleCommit={(nextTitle) => {
              setEditorDocumentTitle(editor, nextTitle)
              setDocumentTitle(nextTitle)
            }}
          >
            <HeroDemoController
              editor={editor}
              onPlannerItemCountChange={onPlannerItemCountChange}
              onPromptLengthChange={onPromptLengthChange}
              onStageChange={onStageChange}
              paused={paused}
            />
          </EditorShell>
        </OpenPencilProvider>
      ) : (
        <CanvasSkeleton />
      )}
    </div>
  )
}

export function HeroDesignerDemo() {
  const [stage, setStage] = useState<NikeDemoStage>("waiting")
  const [progressStage, setProgressStage] = useState<NikeDemoStage>("waiting")
  const [promptLength, setPromptLength] = useState(0)
  const [plannerItemCount, setPlannerItemCount] = useState(0)
  const paused = stage === "paused"

  const handleStageChange = useCallback((nextStage: NikeDemoStage) => {
    setStage(nextStage)
    if (nextStage !== "paused") {
      setProgressStage(nextStage)
    }
  }, [])
  const handlePromptLengthChange = useCallback((length: number) => {
    setPromptLength(length)
  }, [])
  const handlePlannerItemCountChange = useCallback((count: number) => {
    setPlannerItemCount(count)
  }, [])

  return (
    <ThemeProvider>
      <TooltipProvider>
        <div className="grid min-h-[37.625rem] gap-4 lg:grid-cols-[minmax(0,2.45fr)_minmax(17rem,1fr)]">
          <HeroEditorSession
            onPlannerItemCountChange={handlePlannerItemCountChange}
            onPromptLengthChange={handlePromptLengthChange}
            onStageChange={handleStageChange}
            paused={paused}
          />
          <HeroAgentPanel
            plannerItemCount={plannerItemCount}
            progressStage={progressStage}
            promptLength={promptLength}
            stage={stage}
          />
        </div>
      </TooltipProvider>
    </ThemeProvider>
  )
}
