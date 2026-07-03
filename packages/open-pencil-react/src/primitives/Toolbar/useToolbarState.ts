import { useCallback, useMemo, useState } from "react"

import type { EditorToolDef, Tool } from "@open-pencil/core/editor"

const CATEGORY_COUNT = 3

export function useToolbarState() {
  const [mobileCategory, setMobileCategory] = useState(0)
  const [slideDirection, setSlideDirection] = useState(1)

  const hasPrev = mobileCategory > 0
  const hasNext = mobileCategory < CATEGORY_COUNT - 1

  const isActive = useCallback((tool: EditorToolDef, activeTool: Tool) => {
    if (tool.key === activeTool) {
      return true
    }
    return tool.flyout?.includes(activeTool) ?? false
  }, [])

  const activeKeyForTool = useCallback(
    (tool: EditorToolDef, activeTool: Tool): Tool => {
      if (tool.flyout?.includes(activeTool)) {
        return activeTool
      }
      return tool.key
    },
    []
  )

  const goPrev = useCallback(() => {
    setMobileCategory((category) => {
      if (category <= 0) {
        return category
      }
      setSlideDirection(-1)
      return category - 1
    })
  }, [])

  const goNext = useCallback(() => {
    setMobileCategory((category) => {
      if (category >= CATEGORY_COUNT - 1) {
        return category
      }
      setSlideDirection(1)
      return category + 1
    })
  }, [])

  return useMemo(
    () => ({
      activeKeyForTool,
      goNext,
      goPrev,
      hasNext,
      hasPrev,
      isActive,
      mobileCategory,
      slideDirection,
    }),
    [
      activeKeyForTool,
      goNext,
      goPrev,
      hasNext,
      hasPrev,
      isActive,
      mobileCategory,
      slideDirection,
    ]
  )
}
