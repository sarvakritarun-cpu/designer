import { useMemo, type ReactNode } from "react"

import { MIXED, usePosition, type MixedValue } from "../../controls"

export type PositionControlsActions = {
  align: (
    axis: "horizontal" | "vertical",
    align: "min" | "center" | "max"
  ) => void
  commitProp: (
    key: "x" | "y" | "width" | "height" | "rotation",
    value: number,
    label?: string
  ) => void
  flip: (axis: "horizontal" | "vertical") => void
  previewProp: (
    key: "x" | "y" | "width" | "height" | "rotation",
    value: number
  ) => void
  rotate: (degrees: number) => void
  updateProp: (
    key: "x" | "y" | "width" | "height" | "rotation",
    value: number,
    label?: string
  ) => void
}

export type PositionControlsRenderProps = {
  actions: PositionControlsActions
  active: boolean
  hValue: MixedValue<number>
  ids: string[]
  isMulti: boolean
  mixed: typeof MIXED
  rotationValue: MixedValue<number>
  wValue: MixedValue<number>
  xValue: MixedValue<number>
  yValue: MixedValue<number>
}

export type PositionControlsRootProps = {
  children: (props: PositionControlsRenderProps) => ReactNode
}

export function PositionControlsRoot({ children }: PositionControlsRootProps) {
  const state = usePosition()
  const actions = useMemo<PositionControlsActions>(
    () => ({
      align: state.align,
      commitProp: state.commitProp,
      flip: state.flip,
      previewProp: state.previewProp,
      rotate: state.rotate,
      updateProp: state.updateProp,
    }),
    [state]
  )

  return children({
    actions,
    active: state.active,
    hValue: state.height,
    ids: state.ids,
    isMulti: state.isMulti,
    mixed: MIXED,
    rotationValue: state.rotation,
    wValue: state.width,
    xValue: state.x,
    yValue: state.y,
  })
}
