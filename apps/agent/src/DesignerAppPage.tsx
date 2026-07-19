"use client"

import dynamic from "next/dynamic"

import { TooltipProvider } from "@workspace/ui/components/tooltip"

import { AccountMenu } from "@/auth/AccountMenu"
import { AuthenticatedUserProvider } from "@/auth/AuthenticatedUserContext"
import type { AuthenticatedDesignerUser } from "@/auth/auth-types"
import { ThemeProvider } from "@/components/theme-provider"

const DesignerApp = dynamic(() => import("@/App").then((mod) => mod.App), {
  ssr: false,
})

export function DesignerAppPage({ user }: { user: AuthenticatedDesignerUser }) {
  return (
    <AuthenticatedUserProvider user={user}>
      <ThemeProvider>
        <TooltipProvider>
          <DesignerApp />
          <AccountMenu />
        </TooltipProvider>
      </ThemeProvider>
    </AuthenticatedUserProvider>
  )
}
