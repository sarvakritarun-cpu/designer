import { useMemo, type ReactNode } from "react"

import {
  useAlignment,
  type AlignmentCapability,
  type AlignmentOperation,
  type AlignmentReference,
  type DistributionAxis,
} from "../../controls"

export type AlignmentControlsActions = {
  align: (operation: AlignmentOperation) => void
  distribute: (axis: DistributionAxis) => void
}

export type AlignmentReferenceCapabilities = Record<
  AlignmentReference,
  AlignmentCapability
>

export type AlignmentControlsRenderProps = {
  actions: AlignmentControlsActions
  capability: AlignmentCapability
  distributeCapability: AlignmentCapability
  ids: string[]
  keyObjectName: string | null
  reference: AlignmentReference
  referenceCapabilities: AlignmentReferenceCapabilities
  selectionOptions: Array<{ id: string; name: string }>
}

export type AlignmentControlsRootProps = {
  children: (props: AlignmentControlsRenderProps) => ReactNode
  keyObjectId?: string | null
  reference?: AlignmentReference
}

export function AlignmentControlsRoot({
  children,
  keyObjectId,
  reference = "auto",
}: AlignmentControlsRootProps) {
  const state = useAlignment(reference, keyObjectId)
  const actions = useMemo<AlignmentControlsActions>(
    () => ({
      align: state.align,
      distribute: state.distribute,
    }),
    [state]
  )

  return children({
    actions,
    capability: state.capability,
    distributeCapability: state.distributeCapability,
    ids: state.ids,
    keyObjectName: state.keyObject?.name ?? null,
    reference,
    referenceCapabilities: state.referenceCapabilities,
    selectionOptions: state.selectionOptions,
  })
}
