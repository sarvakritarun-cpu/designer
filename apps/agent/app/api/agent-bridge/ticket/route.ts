import {
  CreateAgentBridgeTicketRequestSchema,
  CreateAgentBridgeTicketResponseSchema,
} from "@workspace/agent-contracts"

import {
  authorizeBridgeTicket,
  ensureDesignerBridgeProfile,
} from "@/agent/server/bridge-profile"
import { createAgentBridgeTicket } from "@/agent/server/bridge-ticket"
import { hashMcpIdentifier } from "@/agent/server/mcp-request-context"
import { documentErrorResponse, parseJson } from "@/documents/http"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult

  try {
    const input = await parseJson(request, CreateAgentBridgeTicketRequestSchema)
    const authorized = await authorizeBridgeTicket(authResult.user.id, input)
    if (!authorized) {
      return Response.json(
        {
          error: {
            code: "LEASE_LOST",
            message: "The document editing lease is no longer active.",
          },
        },
        { status: 409 }
      )
    }
    const bridgeRoomId = await ensureDesignerBridgeProfile(authResult.user.id)
    const response = await createAgentBridgeTicket({
      bridgeRoomId,
      browserSessionId: input.browserSessionId,
      clientId: input.clientId,
      documentId: authorized.documentId,
      ownerId: authResult.user.id,
      title: authorized.title,
    })
    console.info(
      JSON.stringify({
        documentHash: hashMcpIdentifier(authorized.documentId),
        event: "bridge.ticket.issued",
        ownerHash: hashMcpIdentifier(authResult.user.id),
        resultClass: "success",
      })
    )
    return Response.json(
      CreateAgentBridgeTicketResponseSchema.parse(response),
      {
        headers: { "cache-control": "no-store" },
      }
    )
  } catch (error) {
    return documentErrorResponse(error)
  }
}
