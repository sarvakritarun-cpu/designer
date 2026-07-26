import { DesignerAppPage } from "@/DesignerAppPage"
import { DocumentDashboardPage } from "@/documents/DocumentDashboardPage"
import { requirePageAuth } from "@/lib/auth-server"
import { getDocumentStorageMode } from "@/storage/r2"

const e2eUser = {
  email: "designer-e2e@sarvakrit.test",
  id: "designer-e2e",
  name: "Designer E2E",
} as const

export default async function DesignPage({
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
