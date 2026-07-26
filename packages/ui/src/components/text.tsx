/* eslint-disable react-refresh/only-export-components */
import {
  type ComponentPropsWithoutRef,
  type ElementType,
  type ReactNode,
} from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@workspace/ui/lib/utils"

const textVariants = cva("", {
  variants: {
    tone: {
      default: "text-foreground",
      muted: "text-muted-foreground",
      inherit: "text-inherit",
    },
    variant: {
      display: "text-display-hero font-marketing",
      section: "text-section-heading font-marketing",
      subheading: "text-sub-heading font-marketing",
      "card-title": "text-card-title font-marketing",
      "body-large": "text-body-large font-marketing",
      body: "text-body-normal font-marketing",
      meta: "font-marketing text-sm leading-5",
    },
    weight: {
      normal: "font-normal",
      medium: "font-medium",
      semibold: "font-semibold",
      bold: "font-bold",
    },
  },
  defaultVariants: {
    tone: "default",
    variant: "body",
  },
})

const DEFAULT_ELEMENT: Record<string, ElementType> = {
  display: "h1",
  section: "h2",
  subheading: "h3",
  "card-title": "h3",
  "body-large": "p",
  body: "p",
  meta: "p",
}

type TextProps = VariantProps<typeof textVariants> &
  Omit<ComponentPropsWithoutRef<"p">, "color"> & {
    as?: ElementType
    children?: ReactNode
  }

function Text({ as, className, tone, variant, weight, ...props }: TextProps) {
  const Component = as ?? DEFAULT_ELEMENT[variant ?? "body"] ?? "p"

  return (
    <Component
      className={cn(textVariants({ tone, variant, weight }), className)}
      {...props}
    />
  )
}

export { Text, textVariants }
