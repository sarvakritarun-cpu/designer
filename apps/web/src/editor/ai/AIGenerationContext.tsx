import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react"
import type { Editor } from "@workspace/open-pencil-react"
import {
  beginAgentViewportRun,
  disableAgentViewportFollow,
  endAgentViewportRun,
  jumpToLatestAgentDesign,
} from "@workspace/open-pencil-react/agent"

import {
  getGenerationStageForTool,
  INITIAL_AI_GENERATION_STATE,
  shouldShowGenerationGhost,
  type AIGenerationState,
} from "./generation-state"

const GHOST_FADE_MS = 220
const COMPLETE_LINGER_MS = 4_000
const CANCELLED_LINGER_MS = 1_500

type TimerRef = MutableRefObject<ReturnType<typeof setTimeout> | null>

function clearTimer(timerRef: TimerRef) {
  if (timerRef.current) clearTimeout(timerRef.current)
  timerRef.current = null
}

type StartGenerationInput = {
  attachmentCount: number
  prompt: string
}

type AIGenerationContextValue = {
  cancel: () => void
  complete: () => void
  dismiss: () => void
  fail: (error: Error) => void
  jumpToDesign: () => boolean
  markCanvasNavigation: () => void
  setActiveTool: (toolName: string) => void
  start: (input: StartGenerationInput) => void
  state: AIGenerationState
}

const AIGenerationContext = createContext<AIGenerationContextValue | null>(null)

export function AIGenerationProvider({
  children,
  editor,
}: {
  children: ReactNode
  editor: Editor
}) {
  const [state, setState] = useState(INITIAL_AI_GENERATION_STATE)
  const stateRef = useRef(state)
  const statusRef = useRef(state.status)
  const ghostTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    stateRef.current = state
    statusRef.current = state.status
  }, [state])

  const clearTimers = useCallback(() => {
    clearTimer(ghostTimerRef)
    clearTimer(settleTimerRef)
  }, [])

  const settleToIdleAfter = useCallback((delay: number) => {
    clearTimer(settleTimerRef)
    settleTimerRef.current = setTimeout(() => {
      statusRef.current = "idle"
      setState(INITIAL_AI_GENERATION_STATE)
    }, delay)
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  useEffect(() => {
    return editor.onEditorEvent("node:created", () => {
      const current = stateRef.current
      if (current.status !== "running" || current.hasCanvasMutation) return

      setState((value) => ({
        ...value,
        ghostFading: value.showGhost,
        hasCanvasMutation: true,
        stage: "building",
      }))

      if (current.showGhost) {
        clearTimer(ghostTimerRef)
        ghostTimerRef.current = setTimeout(() => {
          setState((value) => ({
            ...value,
            ghostFading: false,
            showGhost: false,
          }))
        }, GHOST_FADE_MS)
      }
    })
  }, [editor])

  const start = useCallback(
    ({ attachmentCount, prompt }: StartGenerationInput) => {
      clearTimers()
      beginAgentViewportRun(editor)
      statusRef.current = "running"
      const canvasNodeCount = editor.graph.getChildren(
        editor.state.currentPageId
      ).length

      setState({
        ...INITIAL_AI_GENERATION_STATE,
        showGhost: shouldShowGenerationGhost({
          attachmentCount,
          canvasNodeCount,
          prompt,
        }),
        status: "running",
      })
    },
    [clearTimers, editor]
  )

  const setActiveTool = useCallback((toolName: string) => {
    setState((value) =>
      value.status === "running"
        ? { ...value, stage: getGenerationStageForTool(toolName) }
        : value
    )
  }, [])

  const complete = useCallback(() => {
    clearTimer(ghostTimerRef)
    const current = stateRef.current
    if (statusRef.current !== "running") return

    const focused = jumpToLatestAgentDesign(editor)
    endAgentViewportRun(editor)

    if (!current.hasCanvasMutation && !focused) {
      statusRef.current = "idle"
      setState(INITIAL_AI_GENERATION_STATE)
      return
    }

    statusRef.current = "complete"
    setState((value) => ({
      ...value,
      followEnabled: focused ? true : value.followEnabled,
      ghostFading: false,
      hasCanvasMutation: true,
      showGhost: false,
      status: "complete",
    }))
    settleToIdleAfter(COMPLETE_LINGER_MS)
  }, [editor, settleToIdleAfter])

  const fail = useCallback(
    (error: Error) => {
      if (statusRef.current !== "running") return

      clearTimers()
      endAgentViewportRun(editor)
      statusRef.current = "failed"
      setState((value) => ({
        ...value,
        errorMessage: error.message,
        ghostFading: false,
        status: "failed",
      }))
    },
    [clearTimers, editor]
  )

  const cancel = useCallback(() => {
    if (statusRef.current !== "running") return

    clearTimers()
    endAgentViewportRun(editor)
    statusRef.current = "cancelled"
    setState((value) => ({
      ...value,
      ghostFading: false,
      showGhost: false,
      status: "cancelled",
    }))
    settleToIdleAfter(CANCELLED_LINGER_MS)
  }, [clearTimers, editor, settleToIdleAfter])

  const markCanvasNavigation = useCallback(() => {
    const current = stateRef.current
    if (current.status !== "running" || !current.followEnabled) return

    disableAgentViewportFollow(editor)
    setState((value) => ({ ...value, followEnabled: false }))
  }, [editor])

  const jumpToDesign = useCallback(() => {
    const focused = jumpToLatestAgentDesign(editor)
    if (focused) setState((value) => ({ ...value, followEnabled: true }))
    return focused
  }, [editor])

  const dismiss = useCallback(() => {
    clearTimers()
    statusRef.current = "idle"
    setState(INITIAL_AI_GENERATION_STATE)
  }, [clearTimers])

  const value = useMemo<AIGenerationContextValue>(
    () => ({
      cancel,
      complete,
      dismiss,
      fail,
      jumpToDesign,
      markCanvasNavigation,
      setActiveTool,
      start,
      state,
    }),
    [
      cancel,
      complete,
      dismiss,
      fail,
      jumpToDesign,
      markCanvasNavigation,
      setActiveTool,
      start,
      state,
    ]
  )

  return (
    <AIGenerationContext.Provider value={value}>
      {children}
    </AIGenerationContext.Provider>
  )
}

// The colocated hook is the only public consumer API for this provider.
// eslint-disable-next-line react-refresh/only-export-components
export function useAIGeneration() {
  const value = useContext(AIGenerationContext)
  if (!value) {
    throw new Error("useAIGeneration must be used within AIGenerationProvider")
  }
  return value
}
