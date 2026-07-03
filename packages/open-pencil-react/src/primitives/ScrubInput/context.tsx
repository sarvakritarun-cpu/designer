import {
  createContext,
  useContext,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react"

import type { MIXED } from "../../controls"

export type ScrubInputValue = number | typeof MIXED

export type ScrubInputContextValue = {
  displayValue: string
  editing: boolean
  inputRef: RefObject<HTMLInputElement | null>
  inputValue: string
  isMixed: boolean
  placeholder: string
  scrubbing: boolean
  startEdit: () => void
  startScrub: (event: PointerEvent<HTMLElement>) => void
  commitEdit: (
    event: FocusEvent<HTMLInputElement> | KeyboardEvent<HTMLInputElement>
  ) => void
  liveUpdate: (event: ChangeEvent<HTMLInputElement>) => void
  keydown: (event: KeyboardEvent<HTMLInputElement>) => void
  value: ScrubInputValue
}

export const ScrubInputContext = createContext<ScrubInputContextValue | null>(
  null
)

export function useScrubInput() {
  const context = useContext(ScrubInputContext)
  if (!context) {
    throw new Error(
      "[open-pencil-react] useScrubInput() called outside <ScrubInputRoot>"
    )
  }
  return context
}
