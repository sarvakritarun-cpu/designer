import type { ReactNode } from "react"
import {
  BoxSelect,
  ChevronDown,
  Database,
  ImageDown,
  Paintbrush,
  Palette,
  Pipette,
  Type,
} from "lucide-react"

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
  export: {
    description: "Handout your design",
    icon: ImageDown,
    title: "Export",
  },
  fill: {
    description: "Give colors to your design",
    icon: Palette,
    title: "Fill",
  },
  stroke: {
    description: "Sharp your design",
    icon: Pipette,
    title: "Stroke",
  },
  style: {
    description: "Give looks to your design",
    icon: Paintbrush,
    title: "Style",
  },
  transform: {
    description: "Customize your shape",
    icon: BoxSelect,
    title: "Transform",
  },
  typography: {
    description: "Tune your text",
    icon: Type,
    title: "Typography",
  },
  variables: {
    description: "Bind reusable values",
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
        "overflow-hidden rounded-xl border-0 bg-muted/65 shadow-none data-open:bg-muted/60",
        className
      )}
      data-testid={testId}
      value={kind}
    >
      <AccordionTrigger className="group min-h-11 w-full p-0 text-left hover:no-underline [&>[data-slot=accordion-trigger-icon]]:hidden">
        <Item
          className="min-h-11 rounded-xl border-0 bg-transparent px-3 py-2.5"
          size="xs"
        >
          <ItemMedia className="text-muted-foreground" variant="icon">
            <Icon className="size-4" />
          </ItemMedia>
          <ItemContent className="gap-0">
            <ItemTitle className="text-[13px] leading-4 font-bold text-foreground">
              {title}
            </ItemTitle>
            <ItemDescription className="text-[11px] leading-3.5 text-muted-foreground">
              {meta.description}
            </ItemDescription>
          </ItemContent>
          <ItemActions>
            <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-aria-expanded/accordion-trigger:rotate-180" />
          </ItemActions>
        </Item>
      </AccordionTrigger>
      <AccordionContent className="px-3 pb-3">{children}</AccordionContent>
    </AccordionItem>
  )
}
