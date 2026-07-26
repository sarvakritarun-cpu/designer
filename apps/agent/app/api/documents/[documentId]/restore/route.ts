import {
  CreateDesignerDocumentResponseSchema,
  DesignerDocumentIdSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse } from "@/documents/http"
import { restoreDeletedDocument } from "@/documents/service"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    const document = await restoreDeletedDocument(
      authResult.user.id,
      DesignerDocumentIdSchema.parse((await context.params).documentId)
    )
    return Response.json(
      CreateDesignerDocumentResponseSchema.parse({ document })
    )
  } catch (error) {
    return documentErrorResponse(error)
  }
}
