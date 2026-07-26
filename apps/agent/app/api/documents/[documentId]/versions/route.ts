import {
  DesignerDocumentIdSchema,
  DesignerDocumentVersionListResponseSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse } from "@/documents/http"
import { listDocumentVersions } from "@/documents/service"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function GET(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    const versions = await listDocumentVersions(
      authResult.user.id,
      DesignerDocumentIdSchema.parse((await context.params).documentId)
    )
    return Response.json(
      DesignerDocumentVersionListResponseSchema.parse({ versions })
    )
  } catch (error) {
    return documentErrorResponse(error)
  }
}
