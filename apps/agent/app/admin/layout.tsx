import type { Metadata } from "next"
import type { ReactNode } from "react"

import { AdminShell } from "@/admin/AdminShell"
import { requireAdminPage } from "@/admin/auth"

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Users | Sarvakrit Admin",
}

export default async function AdminLayout({
  children,
}: {
  children: ReactNode
}) {
  const user = await requireAdminPage()
  return <AdminShell user={user}>{children}</AdminShell>
}
