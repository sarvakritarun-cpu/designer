import { notFound } from "next/navigation"
import { DesignerDocumentIdSchema } from "@workspace/agent-contracts"

import { CloudDesignerAppPage } from "@/CloudDesignerAppPage"
import { getDocument } from "@/documents/service"
import { requirePageAuth } from "@/lib/auth-server"
import { getDocumentStorageMode } from "@/storage/r2"

export default async function DesignPage({
  params,
}: {
  params: Promise<{ documentId: string }>
}) {
  const session = await requirePageAuth()
  const parsedId = DesignerDocumentIdSchema.safeParse((await params).documentId)
  if (!parsedId.success) notFound()
  await getDocument(session.user.id, parsedId.data).catch(() => notFound())

  return (
    <CloudDesignerAppPage
      documentId={parsedId.data}
      dualWriteLegacy={getDocumentStorageMode() === "dual"}
      user={session.user}
    />
  )
}
