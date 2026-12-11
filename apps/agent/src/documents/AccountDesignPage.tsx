import { DesignerAppPage } from "@/DesignerAppPage"
import { requirePageAuth } from "@/lib/auth-server"
import { getDocumentStorageMode } from "@/storage/r2"

import { DocumentDashboardPage } from "./DocumentDashboardPage"

const e2eUser = {
  email: "designer-e2e@sarvakrit.test",
  id: "designer-e2e",
  name: "Designer E2E",
} as const

/** /design when accounts are on: the dashboard, or the local editor. */
export async function AccountDesignPage({
  searchParams,
}: {
  searchParams: Promise<{ test?: string }>
}) {
  if (
    process.env.DESIGNER_E2E_BYPASS_AUTH === "1" &&
    "test" in (await searchParams)
  ) {
    return <DesignerAppPage user={e2eUser} />
  }

  const session = await requirePageAuth()

  return getDocumentStorageMode() === "indexeddb" ? (
    <DesignerAppPage user={session.user} />
  ) : (
    <DocumentDashboardPage user={session.user} />
  )
}
