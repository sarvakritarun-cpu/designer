import { useMemo, type ReactNode } from "react"

import type { SceneNode, TextDecoration } from "@open-pencil/core/scene-graph"

import { useTypography } from "../../controls"

export type TypographyFontLoader = (
  family: string,
  style: string
) => Promise<unknown>

export type TypographyControlsActions = {
  align: (value: "CENTER" | "JUSTIFIED" | "LEFT" | "RIGHT") => void
  alignVertical: (value: "BOTTOM" | "CENTER" | "TOP") => void
  commitProp: ReturnType<typeof useTypography>["commitProp"]
  formatting: (values: string[]) => void
  previewProp: ReturnType<typeof useTypography>["previewProp"]
  setDirection: (direction: "AUTO" | "LTR" | "RTL") => void
  setFamily: (family: string) => void
  setWeight: (weight: number) => void
  toggleBold: () => void
  toggleDecoration: (decoration: Exclude<TextDecoration, "NONE">) => void
  toggleItalic: () => void
  updateProp: ReturnType<typeof useTypography>["updateProp"]
}

export type TypographyControlsRenderProps = {
  actions: TypographyControlsActions
  active: boolean
  activeFormatting: ReturnType<typeof useTypography>["activeFormatting"]
  currentWeightLabel: string
  fontFamily: string | symbol
  fontSize: number | symbol
  fontWeight: number | symbol
  hasMissingFonts: boolean
  missingFonts: string[]
  node: SceneNode | null
  textNodes: SceneNode[]
  textAlignHorizontal: ReturnType<typeof useTypography>["textAlignHorizontal"]
  textAlignVertical: ReturnType<typeof useTypography>["textAlignVertical"]
  weights: Record<number, string>
}

export type TypographyControlsRootProps = {
  children: (props: TypographyControlsRenderProps) => ReactNode
  fontLoader?: TypographyFontLoader
}

export function TypographyControlsRoot({
  children,
}: TypographyControlsRootProps) {
  const state = useTypography()

  const actions = useMemo<TypographyControlsActions>(
    () => ({
      align: state.setAlign,
      alignVertical: state.setVerticalAlign,
      formatting(values) {
        const next = new Set(values)
        const current = state.activeFormatting
        if (next.has("bold") !== (current.bold === true)) {
          state.toggleBold()
        }
        if (next.has("italic") !== (current.italic === true)) {
          state.toggleItalic()
        }
        if (next.has("underline") !== (current.underline === true)) {
          state.toggleDecoration("UNDERLINE")
        }
        if (next.has("strikethrough") !== (current.strikethrough === true)) {
          state.toggleDecoration("STRIKETHROUGH")
        }
      },
      setDirection: state.setDirection,
      setFamily: state.setFamily,
      setWeight: state.setWeight,
      toggleBold: state.toggleBold,
      toggleDecoration: state.toggleDecoration,
      toggleItalic: state.toggleItalic,
      commitProp: state.commitProp,
      previewProp: state.previewProp,
      updateProp: state.updateProp,
    }),
    [state]
  )

  return children({
    actions,
    active: state.active,
    activeFormatting: state.activeFormatting,
    currentWeightLabel: state.currentWeightLabel,
    fontFamily: state.fontFamily,
    fontSize: state.fontSize,
    fontWeight: state.fontWeight,
    hasMissingFonts: false,
    missingFonts: [],
    node: state.node,
    textNodes: state.textNodes,
    textAlignHorizontal: state.textAlignHorizontal,
    textAlignVertical: state.textAlignVertical,
    weights: state.weights,
  })
}
