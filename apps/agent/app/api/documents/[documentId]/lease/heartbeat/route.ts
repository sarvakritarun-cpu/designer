import {
  DesignerDocumentIdSchema,
  DesignerDocumentLeaseCredentialSchema,
  DesignerDocumentLeaseResponseSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse, parseJson } from "@/documents/http"
import { heartbeatDocumentLease } from "@/documents/service"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  try {
    const lease = await heartbeatDocumentLease({
      credential: await parseJson(
        request,
        DesignerDocumentLeaseCredentialSchema
      ),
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
