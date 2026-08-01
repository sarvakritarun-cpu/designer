import {
  DesignerDocumentDownloadIntentResponseSchema,
  DesignerDocumentIdSchema,
  DesignerDocumentVersionIdSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse } from "@/documents/http"
import { createDownloadIntent } from "@/documents/service"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    const intent = await createDownloadIntent(
      authResult.user.id,
      DesignerDocumentIdSchema.parse((await context.params).documentId),
      new URL(request.url).searchParams.has("versionId")
        ? DesignerDocumentVersionIdSchema.parse(
            new URL(request.url).searchParams.get("versionId")
          )
        : undefined
    )
    return intent
      ? Response.json(
          DesignerDocumentDownloadIntentResponseSchema.parse(intent)
        )
      : new Response(null, { status: 204 })
  } catch (error) {
    return documentErrorResponse(error)
  }
}
