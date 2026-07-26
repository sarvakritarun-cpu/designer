import {
  CreateDesignerSaveIntentRequestSchema,
  CreateDesignerSaveIntentResponseSchema,
  DesignerDocumentIdSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse, parseJson } from "@/documents/http"
import { createSaveIntent } from "@/documents/service"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    const result = await createSaveIntent({
      documentId: DesignerDocumentIdSchema.parse(
        (await context.params).documentId
      ),
      ownerId: authResult.user.id,
      request: await parseJson(request, CreateDesignerSaveIntentRequestSchema),
    })
    return Response.json(CreateDesignerSaveIntentResponseSchema.parse(result), {
      status: result.status === "committed" ? 200 : 201,
    })
  } catch (error) {
    return documentErrorResponse(error)
  }
}
