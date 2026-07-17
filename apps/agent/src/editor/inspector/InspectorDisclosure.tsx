import {
  AlignCenterHorizontal,
  BoxSelect,
  ChevronDown,
  Database,
  ImageDown,
  Paintbrush,
  Palette,
  Pipette,
  Type,
} from "lucide-react"
import type { ReactNode } from "react"

import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item"
import { cn } from "@workspace/ui/lib/utils"

const SECTION_META = {
  alignment: {
    description: "Align and distribute",
    icon: AlignCenterHorizontal,
    title: "Alignment",
  },
  export: {
    description: "Format and scale",
    icon: ImageDown,
    title: "Export",
  },
  fill: {
    description: "Colors and gradients",
    icon: Palette,
    title: "Fill",
  },
  stroke: {
    description: "Border and weight",
    icon: Pipette,
    title: "Stroke",
  },
  style: {
    description: "Opacity and corners",
    icon: Paintbrush,
    title: "Style",
  },
  transform: {
    description: "Position and size",
    icon: BoxSelect,
    title: "Transform",
  },
  typography: {
    description: "Font and formatting",
    icon: Type,
    title: "Typography",
  },
  variables: {
    description: "Reusable values",
    icon: Database,
    title: "Variables",
  },
}

export type InspectorSectionKind = keyof typeof SECTION_META

export function InspectorDisclosure({
  children,
  className,
  kind,
  testId,
  title: titleOverride,
}: {
  children: ReactNode
  className?: string
  kind: InspectorSectionKind
  testId?: string
  title?: string
}) {
  const meta = SECTION_META[kind]
  const Icon = meta.icon
  const title = titleOverride ?? meta.title

  return (
    <AccordionItem
      className={cn(
        "overflow-hidden rounded-editor-section border border-editor-border bg-editor-surface shadow-none transition-colors duration-150 data-open:bg-editor-surface",
        className
      )}
      data-testid={testId}
      value={kind}
    >
      <AccordionTrigger className="group min-h-11 w-full p-0 text-left hover:bg-transparent hover:no-underline [&>[data-slot=accordion-trigger-icon]]:hidden">
        <Item
          className="min-h-11 rounded-editor-section border-0 bg-transparent px-3 py-2.5"
          size="xs"
        >
          <ItemMedia className="text-editor-text-muted" variant="icon">
            <Icon className="size-4" />
          </ItemMedia>
          <ItemContent className="gap-0">
            <ItemTitle className="text-ui-title font-semibold text-editor-text">
              {title}
            </ItemTitle>
            <ItemDescription className="text-ui-meta text-editor-text-muted">
              {meta.description}
            </ItemDescription>
          </ItemContent>
          <ItemActions>
            <ChevronDown className="size-3.5 text-editor-text-muted transition-transform duration-150 group-aria-expanded/accordion-trigger:rotate-180" />
          </ItemActions>
        </Item>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-3">{children}</AccordionContent>
    </AccordionItem>
  )
}
