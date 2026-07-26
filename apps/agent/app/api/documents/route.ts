import {
  CreateDesignerDocumentRequestSchema,
  CreateDesignerDocumentResponseSchema,
  DesignerDocumentListResponseSchema,
} from "@workspace/agent-contracts"

import { documentErrorResponse, parseJson } from "@/documents/http"
import { createDocument, listDocuments } from "@/documents/service"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function GET(request: Request) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult

  try {
    const url = new URL(request.url)
    return Response.json(
      DesignerDocumentListResponseSchema.parse(
        await listDocuments(authResult.user.id, {
          cursor: url.searchParams.get("cursor"),
          deleted: url.searchParams.get("deleted") === "1",
        })
      )
    )
  } catch (error) {
    return documentErrorResponse(error)
  }
}

export async function POST(request: Request) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult

  try {
    const input = await parseJson(request, CreateDesignerDocumentRequestSchema)
    const document = await createDocument({
      ...input,
      ownerId: authResult.user.id,
    })
    return Response.json(
      CreateDesignerDocumentResponseSchema.parse({ document }),
      { status: 201 }
    )
  } catch (error) {
    return documentErrorResponse(error)
  }
}
