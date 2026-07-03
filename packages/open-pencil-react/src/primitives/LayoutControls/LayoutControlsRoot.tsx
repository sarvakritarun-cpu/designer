import { useMemo, type ReactNode } from "react"

import { useLayout } from "../../controls"

export type LayoutControlsActions = {
  setLayoutMode: ReturnType<typeof useLayout>["setLayoutMode"]
  updateNumber: ReturnType<typeof useLayout>["updateNumber"]
  updateProp: ReturnType<typeof useLayout>["updateProp"]
}

export type LayoutControlsRenderProps = ReturnType<typeof useLayout> & {
  actions: LayoutControlsActions
}

export type LayoutControlsRootProps = {
  children: (props: LayoutControlsRenderProps) => ReactNode
}

export function LayoutControlsRoot({ children }: LayoutControlsRootProps) {
  const state = useLayout()
  const actions = useMemo<LayoutControlsActions>(
    () => ({
      setLayoutMode: state.setLayoutMode,
      updateNumber: state.updateNumber,
      updateProp: state.updateProp,
    }),
    [state]
  )

  return children({ ...state, actions })
}
