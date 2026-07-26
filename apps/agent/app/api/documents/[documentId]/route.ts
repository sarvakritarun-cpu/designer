import {
  CreateDesignerDocumentResponseSchema,
  DesignerDocumentIdSchema,
  UpdateDesignerDocumentRequestSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse, parseJson } from "@/documents/http"
import {
  getDocument,
  softDeleteDocument,
  updateDocument,
} from "@/documents/service"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

async function documentId(context: {
  params: Promise<{ documentId: string }>
}) {
  return DesignerDocumentIdSchema.parse((await context.params).documentId)
}

export async function GET(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    const document = await getDocument(
      authResult.user.id,
      await documentId(context)
    )
    return Response.json(
      CreateDesignerDocumentResponseSchema.parse({ document })
    )
  } catch (error) {
    return documentErrorResponse(error)
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    const document = await updateDocument(
      authResult.user.id,
      await documentId(context),
      await parseJson(request, UpdateDesignerDocumentRequestSchema)
    )
    return Response.json(
      CreateDesignerDocumentResponseSchema.parse({ document })
    )
  } catch (error) {
    return documentErrorResponse(error)
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    await softDeleteDocument(authResult.user.id, await documentId(context))
    return new Response(null, { status: 204 })
  } catch (error) {
    return documentErrorResponse(error)
  }
}
