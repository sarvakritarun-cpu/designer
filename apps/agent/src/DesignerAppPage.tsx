"use client"

import dynamic from "next/dynamic"

import { TooltipProvider } from "@workspace/ui/components/tooltip"

import { ThemeProvider } from "@/components/theme-provider"

const DesignerApp = dynamic(() => import("@/App").then((mod) => mod.App), {
  ssr: false,
})

export function DesignerAppPage() {
  return (
    <ThemeProvider>
      <TooltipProvider>
        <DesignerApp />
      </TooltipProvider>
    </ThemeProvider>
  )
}
