"use client"

import dynamic from "next/dynamic"

import { TooltipProvider } from "@workspace/ui/components/tooltip"

import { AuthenticatedUserProvider } from "@/auth/AuthenticatedUserContext"
import type { AuthenticatedDesignerUser } from "@/auth/auth-types"
import { ThemeProvider } from "@/components/theme-provider"

const CloudDesignerApp = dynamic(
  () =>
    import("@/editor/cloud/CloudDesignerApp").then(
      (mod) => mod.CloudDesignerApp
    ),
  { ssr: false }
)

export function CloudDesignerAppPage({
  documentId,
  previewVersionId,
  user,
}: {
  documentId: string
  previewVersionId: string | null
  user: AuthenticatedDesignerUser
}) {
  return (
    <AuthenticatedUserProvider user={user}>
      <ThemeProvider>
        <TooltipProvider>
          <CloudDesignerApp
            documentId={documentId}
            previewVersionId={previewVersionId}
          />
        </TooltipProvider>
      </ThemeProvider>
    </AuthenticatedUserProvider>
  )
}
