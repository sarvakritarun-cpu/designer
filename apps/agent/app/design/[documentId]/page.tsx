import { notFound } from "next/navigation"
import {
  DesignerDocumentIdSchema,
  DesignerDocumentVersionIdSchema,
} from "@workspace/agent-contracts"

import { CloudDesignerAppPage } from "@/CloudDesignerAppPage"
import { getDocument } from "@/documents/service"
import { requirePageAuth } from "@/lib/auth-server"

export default async function DesignPage({
  params,
  searchParams,
}: {
  params: Promise<{ documentId: string }>
  searchParams: Promise<{ version?: string }>
}) {
  const session = await requirePageAuth()
  const parsedId = DesignerDocumentIdSchema.safeParse((await params).documentId)
  if (!parsedId.success) notFound()
  const rawVersion = (await searchParams).version
  const parsedVersion = rawVersion
    ? DesignerDocumentVersionIdSchema.safeParse(rawVersion)
    : null
  if (parsedVersion && !parsedVersion.success) notFound()
  await getDocument(session.user.id, parsedId.data).catch(() => notFound())

  return (
    <CloudDesignerAppPage
      documentId={parsedId.data}
      previewVersionId={parsedVersion?.data ?? null}
      user={session.user}
    />
  )
}
