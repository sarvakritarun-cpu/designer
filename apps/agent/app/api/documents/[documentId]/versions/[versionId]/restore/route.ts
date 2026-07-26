import {
  CommitDesignerDocumentVersionResponseSchema,
  DesignerDocumentIdSchema,
  DesignerDocumentVersionIdSchema,
  RestoreDesignerDocumentVersionRequestSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse, parseJson } from "@/documents/http"
import { restoreDocumentVersion } from "@/documents/service"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: {
    params: Promise<{ documentId: string; versionId: string }>
  }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    const params = await context.params
    const input = await parseJson(
      request,
      RestoreDesignerDocumentVersionRequestSchema
    )
    const result = await restoreDocumentVersion({
      ...input,
      credential: input,
      documentId: DesignerDocumentIdSchema.parse(params.documentId),
      ownerId: authResult.user.id,
      versionId: DesignerDocumentVersionIdSchema.parse(params.versionId),
    })
    return Response.json(
      CommitDesignerDocumentVersionResponseSchema.parse(result)
    )
  } catch (error) {
    return documentErrorResponse(error)
  }
}
