import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react"

import { isMixed } from "../../controls"
import { ScrubInputContext, type ScrubInputValue } from "./context"

export type ScrubInputActions = {
  commitEdit: (
    event: FocusEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>
  ) => void
  keydown: (event: KeyboardEvent<HTMLInputElement>) => void
  startEdit: () => void
  startScrub: (event: ReactPointerEvent<HTMLElement>) => void
}

export type ScrubInputRenderProps = {
  actions: ScrubInputActions
  displayValue: string
  editing: boolean
  isMixed: boolean
  placeholder: string
  scrubbing: boolean
  value: ScrubInputValue
}

export type ScrubInputRootProps = {
  children: (props: ScrubInputRenderProps) => ReactNode
  max?: number
  min?: number
  onChange?: (value: number) => void
  onCommit?: (value: number, previous: number) => void
  onEditingChange?: (editing: boolean) => void
  placeholder?: string
  sensitivity?: number
  step?: number
  value: ScrubInputValue
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function ScrubInputRoot({
  children,
  max = Infinity,
  min = -Infinity,
  onChange,
  onCommit,
  onEditingChange,
  placeholder = "Mixed",
  sensitivity = 1,
  step = 1,
  value,
}: ScrubInputRootProps) {
  const [editing, setEditing] = useState(false)
  const [scrubbing, setScrubbing] = useState(false)
  const [draft, setDraft] = useState("")
  const inputRef = useRef<HTMLInputElement | null>(null)
  const mixed = isMixed(value)
  const numericValue = typeof value === "number" ? value : 0
  const displayValue = mixed ? "" : String(Math.round(numericValue * 100) / 100)

  useEffect(() => {
    if (!editing) {
      setDraft(displayValue)
    }
  }, [displayValue, editing])

  useEffect(() => {
    onEditingChange?.(editing)
  }, [editing, onEditingChange])

  const startEdit = useCallback(() => {
    setDraft(displayValue)
    setEditing(true)
    requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    })
  }, [displayValue])

  const commitEdit = useCallback(
    (
      _event: FocusEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>
    ) => {
      if (!editing) {
        return
      }
      const next = Number(draft)
      const previous = numericValue
      setEditing(false)
      if (!Number.isNaN(next)) {
        const clamped = clamp(next, min, max)
        onChange?.(clamped)
        if (clamped !== previous) {
          onCommit?.(clamped, previous)
        }
      }
    },
    [draft, editing, max, min, numericValue, onChange, onCommit]
  )

  const liveUpdate = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const nextDraft = event.currentTarget.value
      setDraft(nextDraft)
      const next = Number(nextDraft)
      if (!Number.isNaN(next)) {
        onChange?.(clamp(next, min, max))
      }
    },
    [max, min, onChange]
  )

  const keydown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.code === "Enter") {
        commitEdit(event)
      } else if (event.code === "Escape") {
        setEditing(false)
      }
    },
    [commitEdit]
  )

  const startScrub = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      event.preventDefault()
      const startX = event.clientX
      let lastX = startX
      let accumulated = numericValue
      const previous = numericValue
      let hasMoved = false

      function onPointerMove(moveEvent: PointerEvent) {
        const dx = moveEvent.clientX - lastX
        lastX = moveEvent.clientX
        if (!hasMoved && Math.abs(moveEvent.clientX - startX) > 2) {
          hasMoved = true
          setScrubbing(true)
          document.body.style.cursor = "ew-resize"
        }
        if (hasMoved) {
          accumulated += dx * step * sensitivity
          onChange?.(Math.round(clamp(accumulated, min, max)))
        }
      }

      function onPointerUp() {
        document.removeEventListener("pointermove", onPointerMove)
        document.removeEventListener("pointerup", onPointerUp)
        document.body.style.cursor = ""
        setScrubbing(false)
        if (hasMoved) {
          const committed = Math.round(clamp(accumulated, min, max))
          if (committed !== previous) {
            onCommit?.(committed, previous)
          }
        } else {
          startEdit()
        }
      }

      document.addEventListener("pointermove", onPointerMove)
      document.addEventListener("pointerup", onPointerUp)
    },
    [max, min, numericValue, onChange, onCommit, sensitivity, startEdit, step]
  )

  const actions = useMemo<ScrubInputActions>(
    () => ({ commitEdit, keydown, startEdit, startScrub }),
    [commitEdit, keydown, startEdit, startScrub]
  )

  const context = useMemo(
    () => ({
      displayValue,
      editing,
      inputRef,
      inputValue: draft,
      isMixed: mixed,
      placeholder,
      scrubbing,
      startEdit,
      startScrub,
      commitEdit,
      liveUpdate,
      keydown,
      value,
    }),
    [
      commitEdit,
      displayValue,
      draft,
      editing,
      keydown,
      liveUpdate,
      mixed,
      placeholder,
      scrubbing,
      startEdit,
      startScrub,
      value,
    ]
  )

  return (
    <ScrubInputContext.Provider value={context}>
      {children({
        actions,
        displayValue,
        editing,
        isMixed: mixed,
        placeholder,
        scrubbing,
        value,
      })}
    </ScrubInputContext.Provider>
  )
}
