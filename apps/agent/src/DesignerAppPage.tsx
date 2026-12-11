"use client"

import dynamic from "next/dynamic"

import { TooltipProvider } from "@workspace/ui/components/tooltip"

import { AuthenticatedUserProvider } from "@/auth/AuthenticatedUserContext"
import type { AuthenticatedDesignerUser } from "@/auth/auth-types"
import { ThemeProvider } from "@/components/theme-provider"

const DesignerApp = dynamic(() => import("@/App").then((mod) => mod.App), {
  ssr: false,
})

/** The local editor. Without a `user` it runs signed out. */
export function DesignerAppPage({
  user,
}: {
  user?: AuthenticatedDesignerUser
}) {
  const app = (
    <ThemeProvider>
      <TooltipProvider>
        <DesignerApp />
      </TooltipProvider>
    </ThemeProvider>
  )

  return user ? (
    <AuthenticatedUserProvider user={user}>{app}</AuthenticatedUserProvider>
  ) : (
    app
  )
}
