import {
  DesignerDocumentIdSchema,
  DesignerDocumentLeaseCredentialSchema,
  DesignerDocumentLeaseRequestSchema,
  DesignerDocumentLeaseResponseSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse, parseJson } from "@/documents/http"
import { acquireDocumentLease, releaseDocumentLease } from "@/documents/service"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    const input = await parseJson(request, DesignerDocumentLeaseRequestSchema)
    const lease = await acquireDocumentLease({
      ...input,
      documentId: DesignerDocumentIdSchema.parse(
        (await context.params).documentId
      ),
      ownerId: authResult.user.id,
    })
    return Response.json(DesignerDocumentLeaseResponseSchema.parse(lease))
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
    await releaseDocumentLease({
      credential: await parseJson(
        request,
        DesignerDocumentLeaseCredentialSchema
      ),
      documentId: DesignerDocumentIdSchema.parse(
        (await context.params).documentId
      ),
      ownerId: authResult.user.id,
    })
    return new Response(null, { status: 204 })
  } catch (error) {
    return documentErrorResponse(error)
  }
}
