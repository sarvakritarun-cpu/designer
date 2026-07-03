import { useMemo, type ReactNode } from "react"

import type { SceneNode } from "@open-pencil/core/scene-graph"

import { useAppearance, type MixedValue } from "../../controls"

export type AppearanceCornerKey =
  | "bottomLeftRadius"
  | "bottomRightRadius"
  | "cornerRadius"
  | "topLeftRadius"
  | "topRightRadius"

export type AppearanceControlsActions = {
  commitCornerProp: (
    key: AppearanceCornerKey,
    value: number,
    label?: string
  ) => void
  commitOpacity: (percent: number, label?: string) => void
  previewCornerProp: (key: AppearanceCornerKey, value: number) => void
  previewOpacity: (percent: number) => void
  setVisible: (visible: boolean) => void
  toggleIndependentCorners: () => void
  toggleVisibility: () => void
  updateCornerProp: (
    key: AppearanceCornerKey,
    value: number,
    label?: string
  ) => void
  updateOpacity: (percent: number, label?: string) => void
}

export type AppearanceControlsRenderProps = {
  actions: AppearanceControlsActions
  active: boolean
  cornerRadiusValue: MixedValue<number>
  hasCornerRadius: boolean
  independentCorners: MixedValue<boolean>
  isMulti: boolean
  node: SceneNode | null
  opacityPercent: MixedValue<number>
  visibilityState: "hidden" | "mixed" | "visible"
}

export type AppearanceControlsRootProps = {
  children: (props: AppearanceControlsRenderProps) => ReactNode
}

export function AppearanceControlsRoot({
  children,
}: AppearanceControlsRootProps) {
  const state = useAppearance()
  const actions = useMemo<AppearanceControlsActions>(
    () => ({
      commitCornerProp: state.commitCornerProp,
      commitOpacity: state.commitOpacity,
      previewCornerProp: state.previewCornerProp,
      previewOpacity: state.previewOpacity,
      setVisible: state.setVisible,
      toggleIndependentCorners: state.toggleIndependentCorners,
      toggleVisibility: state.toggleVisibility,
      updateCornerProp: state.updateCornerProp,
      updateOpacity: state.updateOpacity,
    }),
    [state]
  )

  return children({
    actions,
    active: state.active,
    cornerRadiusValue: state.cornerRadius,
    hasCornerRadius: state.canEditCornerRadius,
    independentCorners: state.independentCorners,
    isMulti: state.isMulti,
    node: state.node,
    opacityPercent: state.opacityPercent,
    visibilityState: state.visibilityState,
  })
}
