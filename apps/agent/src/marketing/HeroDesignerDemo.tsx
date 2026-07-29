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
  Check,
  CirclePause,
  LoaderCircle,
  Palette,
  ScanSearch,
  Shapes,
  Sparkles,
  Type,
} from "lucide-react"

import {
  OpenPencilProvider,
  useEditorShortcuts,
  type Editor,
} from "@workspace/open-pencil-react"
import {
  handleAgentMutationRequest,
  type AgentBridgeRequest,
} from "@workspace/open-pencil-react/agent"
import { TooltipProvider } from "@workspace/ui/components/tooltip"

import { ThemeProvider } from "@/components/theme-provider"
import { EditorShell } from "@/editor/EditorShell"
import { CanvasSkeleton } from "@/editor/canvas/EditorCanvas"
import { createAppEditor, setEditorDocumentTitle } from "@/editor/create-editor"
import { useAIGeneration } from "@/editor/ai/AIGenerationContext"

const DEMO_PROMPT =
  "Create a bold social post for a creative studio launching an AI design tool."

type DemoStage =
  | "waiting"
  | "typing"
  | "planning"
  | "building"
  | "content"
  | "styling"
  | "reviewing"
  | "complete"
  | "paused"

type DemoActivity = {
  icon: typeof Shapes
  label: string
  stage: DemoStage
}

const ACTIVITIES: readonly DemoActivity[] = [
  { icon: ScanSearch, label: "Planning the composition", stage: "planning" },
  { icon: Shapes, label: "Building the editable layout", stage: "building" },
  { icon: Type, label: "Adding the message hierarchy", stage: "content" },
  { icon: Palette, label: "Refining color and typography", stage: "styling" },
  { icon: Sparkles, label: "Reviewing the final design", stage: "reviewing" },
] as const

const STAGE_ORDER: readonly DemoStage[] = [
  "waiting",
  "typing",
  "planning",
  "building",
  "content",
  "styling",
  "reviewing",
  "complete",
]

function stageIndex(stage: DemoStage) {
  return STAGE_ORDER.indexOf(stage)
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }

    const timeout = window.setTimeout(resolve, ms)
    signal.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timeout)
        reject(signal.reason)
      },
      { once: true }
    )
  })
}

function solidFill(hex: string) {
  const normalized = hex.replace("#", "")
  const value = Number.parseInt(normalized, 16)

  return [
    {
      color: {
        a: 1,
        b: (value & 0xff) / 255,
        g: ((value >> 8) & 0xff) / 255,
        r: ((value >> 16) & 0xff) / 255,
      },
      opacity: 1,
      type: "SOLID",
      visible: true,
    },
  ]
}

async function mutate(editor: Editor, request: AgentBridgeRequest) {
  const response = await handleAgentMutationRequest(editor, request)
  if (!response) {
    throw new Error(`Unsupported demo mutation: ${request.method}`)
  }
  if (!response.ok) {
    throw new Error(response.error.message)
  }
  return response.result as Record<string, unknown>
}

async function createNode(
  editor: Editor,
  requestId: string,
  params: Record<string, unknown>
) {
  const result = await mutate(editor, {
    id: requestId,
    method: "agent.create_node",
    params,
  })
  const createdNodeId = result.createdNodeId
  if (typeof createdNodeId !== "string") {
    throw new Error("The demo mutation did not return a node id.")
  }
  return createdNodeId
}

async function refreshEditorFonts(editor: Editor, frameId: string) {
  await editor.loadFontsForNodes([frameId])
  await Promise.all(
    editor.canvasRenderers.map((renderer) => renderer.loadFonts())
  )
  editor.requestRender()
}

function EmbeddedShortcuts() {
  useEditorShortcuts()
  return null
}

function HeroDemoController({
  editor,
  onPromptLengthChange,
  onStageChange,
  paused,
}: {
  editor: Editor
  onPromptLengthChange: (length: number) => void
  onStageChange: (stage: DemoStage) => void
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
    const { signal } = controller
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    const delay = (milliseconds: number) =>
      sleep(reducedMotion ? Math.min(milliseconds, 80) : milliseconds, signal)

    const run = async () => {
      try {
        onStageChange("waiting")
        await delay(500)
        onStageChange("typing")

        if (reducedMotion) {
          onPromptLengthChange(DEMO_PROMPT.length)
        } else {
          for (let index = 1; index <= DEMO_PROMPT.length; index += 2) {
            onPromptLengthChange(Math.min(index, DEMO_PROMPT.length))
            await delay(22)
          }
          onPromptLengthChange(DEMO_PROMPT.length)
        }

        await delay(320)
        onStageChange("planning")
        startGeneration({ attachmentCount: 0, prompt: DEMO_PROMPT })
        await delay(700)

        onStageChange("building")
        setActiveTool("create_node")
        const frameId = await createNode(editor, "hero_demo_frame", {
          height: 1200,
          props: {
            clipsContent: true,
            fills: solidFill("#f6f0e7"),
            name: "AI Creative Launch",
          },
          type: "FRAME",
          width: 1080,
          x: 0,
          y: 0,
        })
        await delay(550)

        await createNode(editor, "hero_demo_background", {
          height: 1040,
          parentId: frameId,
          props: {
            cornerRadius: 52,
            fills: solidFill("#1d1d1b"),
            name: "Poster background",
          },
          type: "RECTANGLE",
          width: 920,
          x: 80,
          y: 80,
        })
        await delay(520)

        await createNode(editor, "hero_demo_orbit", {
          height: 330,
          parentId: frameId,
          props: {
            fills: solidFill("#ed6a43"),
            name: "Coral orbit",
            opacity: 1,
          },
          type: "ELLIPSE",
          width: 330,
          x: 650,
          y: 128,
        })
        await delay(480)

        await createNode(editor, "hero_demo_accent", {
          height: 520,
          parentId: frameId,
          props: {
            cornerRadius: 32,
            fills: solidFill("#5368f0"),
            name: "Cobalt accent",
            rotation: 12,
          },
          type: "RECTANGLE",
          width: 164,
          x: 744,
          y: 494,
        })
        await delay(520)

        onStageChange("content")
        setActiveTool("set_text_properties")
        await createNode(editor, "hero_demo_eyebrow", {
          height: 42,
          parentId: frameId,
          props: {
            fills: solidFill("#ed6a43"),
            fontFamily: "Inter",
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: 4,
            lineHeight: 34,
            name: "Eyebrow",
            text: "AI-POWERED CREATIVE STUDIO",
          },
          type: "TEXT",
          width: 620,
          x: 132,
          y: 166,
        })
        await refreshEditorFonts(editor, frameId)
        await delay(540)

        await createNode(editor, "hero_demo_headline", {
          height: 420,
          parentId: frameId,
          props: {
            fills: solidFill("#f8f3eb"),
            fontFamily: "Inter",
            fontSize: 132,
            fontWeight: 800,
            letterSpacing: -7,
            lineHeight: 126,
            name: "Headline",
            text: "MAKE\nIDEAS\nVISIBLE",
            textAutoResize: "NONE",
          },
          type: "TEXT",
          width: 740,
          x: 126,
          y: 278,
        })
        await refreshEditorFonts(editor, frameId)
        await delay(560)

        await createNode(editor, "hero_demo_caption", {
          height: 92,
          parentId: frameId,
          props: {
            fills: solidFill("#b6b4ae"),
            fontFamily: "Inter",
            fontSize: 28,
            fontWeight: 500,
            lineHeight: 40,
            name: "Supporting copy",
            text: "From a simple prompt to an editable,\nproduction-ready graphic.",
            textAutoResize: "NONE",
          },
          type: "TEXT",
          width: 610,
          x: 130,
          y: 824,
        })
        await refreshEditorFonts(editor, frameId)
        await delay(520)

        const ctaId = await createNode(editor, "hero_demo_cta", {
          height: 92,
          parentId: frameId,
          props: {
            cornerRadius: 46,
            fills: solidFill("#f8f3eb"),
            name: "Launch badge",
          },
          type: "RECTANGLE",
          width: 362,
          x: 128,
          y: 968,
        })
        await delay(360)

        await createNode(editor, "hero_demo_cta_text", {
          height: 36,
          parentId: frameId,
          props: {
            fills: solidFill("#1d1d1b"),
            fontFamily: "Inter",
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: 1.2,
            name: "Launch label",
            text: "LAUNCHING TODAY  →",
          },
          type: "TEXT",
          width: 286,
          x: 166,
          y: 997,
        })
        await refreshEditorFonts(editor, frameId)
        await delay(450)

        onStageChange("styling")
        setActiveTool("batch_update")
        await mutate(editor, {
          id: "hero_demo_polish",
          method: "agent.batch_update",
          params: {
            operations: [
              {
                id: ctaId,
                props: {
                  effects: [
                    {
                      color: { a: 0.24, b: 0, g: 0, r: 0 },
                      offset: { x: 0, y: 12 },
                      radius: 28,
                      spread: 0,
                      type: "DROP_SHADOW",
                      visible: true,
                    },
                  ],
                },
              },
            ],
          },
        })
        await delay(700)

        onStageChange("reviewing")
        setActiveTool("analyze_spacing")
        await delay(900)

        completeGeneration()
        editor.select([frameId])
        editor.zoomToSelection()
        editor.requestRender()
        onStageChange("complete")
      } catch (error) {
        if (!signal.aborted) {
          failGeneration(
            error instanceof Error ? error : new Error("Demo generation failed")
          )
        }
      }
    }

    void run()
    return () => controller.abort()
  }, [
    cancelGeneration,
    completeGeneration,
    editor,
    failGeneration,
    onPromptLengthChange,
    onStageChange,
    paused,
    setActiveTool,
    startGeneration,
  ])

  return null
}

function HeroAgentPanel({
  promptLength,
  stage,
}: {
  promptLength: number
  stage: DemoStage
}) {
  const currentIndex = stageIndex(stage)
  const running = !["complete", "paused"].includes(stage)

  return (
    <aside
      aria-label="AI design demo"
      className="relative flex min-h-[31rem] flex-col overflow-hidden rounded-xl border border-white/80 bg-white text-[#1c1c1c] shadow-[0_1px_0_rgba(28,28,28,0.03)] lg:min-h-0"
    >
      <div className="flex h-14 shrink-0 items-center border-b border-[#eceae4] px-4">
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
        <div className="ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-[#f5f3ee] px-3.5 py-3 text-[0.72rem] leading-5">
          {DEMO_PROMPT.slice(0, promptLength)}
          {stage === "typing" ? (
            <span className="ml-0.5 inline-block h-3 w-px animate-pulse bg-[#1c1c1c]" />
          ) : null}
        </div>

        <div className="rounded-2xl border border-[#eceae4] bg-[#fbfaf7] p-3">
          <div className="mb-2.5 flex items-center gap-2">
            {stage === "complete" ? (
              <Check className="size-3.5 text-emerald-600" />
            ) : stage === "paused" ? (
              <CirclePause className="size-3.5 text-[#ed6a43]" />
            ) : (
              <LoaderCircle className="size-3.5 animate-spin text-[#ed6a43]" />
            )}
            <p className="text-[0.68rem] font-semibold">
              {stage === "complete"
                ? "Editable design created"
                : stage === "paused"
                  ? "You took control of the canvas"
                  : "Designing your canvas…"}
            </p>
          </div>

          <div className="space-y-1">
            {ACTIVITIES.map((activity) => {
              const activityIndex = stageIndex(activity.stage)
              const complete =
                stage === "complete" ||
                (currentIndex >= 0 && currentIndex > activityIndex)
              const active = stage === activity.stage
              const ActivityIcon = activity.icon

              return (
                <div
                  className={`flex min-h-8 items-center gap-2 rounded-lg px-2 text-[0.65rem] transition-colors ${
                    active
                      ? "bg-white text-[#1c1c1c] shadow-[0_1px_3px_rgba(28,28,28,0.06)]"
                      : "text-[#77746d]"
                  }`}
                  key={activity.stage}
                >
                  <span
                    className={`grid size-5 place-items-center rounded-md ${
                      complete
                        ? "bg-emerald-50 text-emerald-600"
                        : active
                          ? "bg-[#ed6a43]/10 text-[#ed6a43]"
                          : "bg-[#f1efe9] text-[#8c8982]"
                    }`}
                  >
                    {complete ? (
                      <Check className="size-3" />
                    ) : active ? (
                      <LoaderCircle className="size-3 animate-spin" />
                    ) : (
                      <ActivityIcon className="size-3" />
                    )}
                  </span>
                  <span className={active ? "agent-shimmer" : ""}>
                    {activity.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </aside>
  )
}

function HeroEditorSession({
  onPromptLengthChange,
  onStageChange,
  paused,
}: {
  onPromptLengthChange: (length: number) => void
  onStageChange: (stage: DemoStage) => void
  paused: boolean
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [documentTitle, setDocumentTitle] = useState("Social Post")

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
    setEditorDocumentTitle(nextEditor, "Social Post")
    setEditor(nextEditor)
  }, [])

  return (
    <div
      className="relative min-h-[31rem] overflow-hidden rounded-xl border border-white/80 bg-editor-canvas shadow-[0_1px_0_rgba(28,28,28,0.03)] lg:min-h-0"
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
  const [stage, setStage] = useState<DemoStage>("waiting")
  const [promptLength, setPromptLength] = useState(0)
  const paused = stage === "paused"

  const handleStageChange = useCallback((nextStage: DemoStage) => {
    setStage(nextStage)
  }, [])
  const handlePromptLengthChange = useCallback((length: number) => {
    setPromptLength(length)
  }, [])

  return (
    <ThemeProvider defaultTheme="light" storageKey="marketing-demo-theme">
      <TooltipProvider>
        <div className="grid min-h-[37.625rem] gap-4 lg:grid-cols-[minmax(0,2.45fr)_minmax(17rem,1fr)]">
          <HeroEditorSession
            onPromptLengthChange={handlePromptLengthChange}
            onStageChange={handleStageChange}
            paused={paused}
          />
          <HeroAgentPanel promptLength={promptLength} stage={stage} />
        </div>
      </TooltipProvider>
    </ThemeProvider>
  )
}
