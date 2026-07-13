import { useState, type ComponentType } from "react"
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceBetween,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceBetween,
} from "lucide-react"

import {
  AlignmentControlsRoot,
  type AlignmentOperation,
  type AlignmentReference,
  type DistributionAxis,
} from "@workspace/open-pencil-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { InspectorDisclosure } from "../InspectorDisclosure"
import { InspectorIconButton } from "../InspectorIconButton"

const ALIGN_ACTIONS: Array<{
  icon: ComponentType<{ className?: string }>
  label: string
  operation: AlignmentOperation
}> = [
  { icon: AlignStartVertical, label: "Align left", operation: "left" },
  {
    icon: AlignCenterVertical,
    label: "Align horizontal centers",
    operation: "horizontal-center",
  },
  { icon: AlignEndVertical, label: "Align right", operation: "right" },
  { icon: AlignStartHorizontal, label: "Align top", operation: "top" },
  {
    icon: AlignCenterHorizontal,
    label: "Align vertical centers",
    operation: "vertical-center",
  },
  { icon: AlignEndHorizontal, label: "Align bottom", operation: "bottom" },
]

const DISTRIBUTE_ACTIONS: Array<{
  axis: DistributionAxis
  icon: ComponentType<{ className?: string }>
  label: string
}> = [
  {
    axis: "horizontal",
    icon: AlignHorizontalSpaceBetween,
    label: "Distribute horizontal spacing",
  },
  {
    axis: "vertical",
    icon: AlignVerticalSpaceBetween,
    label: "Distribute vertical spacing",
  },
]

const REFERENCE_OPTIONS: Array<{
  label: string
  value: AlignmentReference
}> = [
  { label: "Auto", value: "auto" },
  { label: "Parent", value: "parent" },
  { label: "Selection bounds", value: "selection" },
  { label: "Key object", value: "key-object" },
]

function resolvedReferenceLabel(
  reference: "key-object" | "parent" | "selection"
) {
  if (reference === "key-object") return "Key object"
  if (reference === "parent") return "Parent"
  return "Selection bounds"
}

export function AlignmentSection() {
  const [reference, setReference] = useState<AlignmentReference>("auto")
  const [keyObjectId, setKeyObjectId] = useState<string | null>(null)

  return (
    <AlignmentControlsRoot keyObjectId={keyObjectId} reference={reference}>
      {({
        actions,
        capability,
        distributeCapability,
        keyObjectName,
        referenceCapabilities,
        selectionOptions,
      }) => {
        const alignTooltip = capability.reason ?? undefined
        const distributeTooltip = distributeCapability.reason ?? undefined
        const resolved = capability.resolvedReference

        return (
          <InspectorDisclosure kind="alignment" testId="inspector-alignment">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  className="text-ui-meta font-medium text-editor-text-muted"
                  htmlFor="alignment-reference"
                >
                  Align relative to
                </label>
                <Select
                  onValueChange={(value) => {
                    if (value) setReference(value as AlignmentReference)
                  }}
                  value={reference}
                >
                  <SelectTrigger
                    aria-label="Align relative to"
                    className="w-full"
                    id="alignment-reference"
                    size="sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="start">
                    {REFERENCE_OPTIONS.map((option) => (
                      <SelectItem
                        disabled={
                          option.value !== "auto" &&
                          !referenceCapabilities[option.value].enabled
                        }
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {reference === "key-object" && capability.keyObjectId && (
                  <Select
                    onValueChange={(value) => setKeyObjectId(value)}
                    value={capability.keyObjectId}
                  >
                    <SelectTrigger
                      aria-label="Key object"
                      className="w-full"
                      size="sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="start">
                      {selectionOptions.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <p
                  className="min-h-4 truncate text-ui-meta text-editor-text-muted"
                  data-testid="alignment-reference-status"
                  title={capability.reason ?? undefined}
                >
                  {capability.reason
                    ? capability.reason
                    : resolved === "key-object"
                      ? `Key: ${keyObjectName ?? "last selected layer"}`
                      : resolved
                        ? `Using ${resolvedReferenceLabel(resolved).toLowerCase()}`
                        : "Choose an alignment reference"}
                </p>
              </div>

              <div>
                <p className="mb-1.5 text-ui-meta font-medium text-editor-text-muted">
                  Align
                </p>
                <div className="grid grid-cols-6 gap-1 rounded-editor-section bg-editor-control p-1">
                  {ALIGN_ACTIONS.map(({ icon: Icon, label, operation }) => (
                    <InspectorIconButton
                      className="w-full hover:bg-editor-control-hover"
                      disabled={!capability.enabled}
                      key={operation}
                      label={label}
                      onClick={() => actions.align(operation)}
                      size="icon-sm"
                      testId={`align-${operation}`}
                      tooltip={
                        alignTooltip ? `${label}: ${alignTooltip}` : label
                      }
                    >
                      <Icon className="size-4" />
                    </InspectorIconButton>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-ui-meta font-medium text-editor-text-muted">
                  Distribute spacing
                </p>
                <div className="grid grid-cols-2 gap-1 rounded-editor-section bg-editor-control p-1">
                  {DISTRIBUTE_ACTIONS.map(({ axis, icon: Icon, label }) => (
                    <InspectorIconButton
                      className="w-full hover:bg-editor-control-hover"
                      disabled={!distributeCapability.enabled}
                      key={axis}
                      label={label}
                      onClick={() => actions.distribute(axis)}
                      size="icon-sm"
                      testId={`distribute-${axis}`}
                      tooltip={
                        distributeTooltip
                          ? `${label}: ${distributeTooltip}`
                          : label
                      }
                    >
                      <Icon className="size-4" />
                    </InspectorIconButton>
                  ))}
                </div>
              </div>
            </div>
          </InspectorDisclosure>
        )
      }}
    </AlignmentControlsRoot>
  )
}
