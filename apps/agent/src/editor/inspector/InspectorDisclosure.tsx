import {
  AlignCenterHorizontal,
  BoxSelect,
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
        "overflow-hidden rounded-lg border border-border bg-background last:border-b",
        className
      )}
      data-testid={testId}
      value={kind}
    >
      <AccordionTrigger className="min-h-11 gap-2 px-3 py-0 hover:no-underline">
        <Item className="min-w-0 flex-1 items-center px-0 py-2.5" size="xs">
          <ItemMedia className="text-muted-foreground" variant="icon-simple">
            <Icon className="size-4" />
          </ItemMedia>
          <ItemContent className="gap-0">
            <ItemTitle className="text-sm font-medium text-foreground">
              {title}
            </ItemTitle>
            <ItemDescription className="text-xs text-muted-foreground">
              {meta.description}
            </ItemDescription>
          </ItemContent>
        </Item>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-3">{children}</AccordionContent>
    </AccordionItem>
  )
}
