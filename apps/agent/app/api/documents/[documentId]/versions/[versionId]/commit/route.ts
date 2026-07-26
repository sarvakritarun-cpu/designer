import {
  CommitDesignerDocumentVersionRequestSchema,
  CommitDesignerDocumentVersionResponseSchema,
  DesignerDocumentIdSchema,
  DesignerDocumentVersionIdSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse, parseJson } from "@/documents/http"
import { commitDocumentVersion } from "@/documents/service"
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
    const result = await commitDocumentVersion({
      credential: await parseJson(
        request,
        CommitDesignerDocumentVersionRequestSchema
      ),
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
