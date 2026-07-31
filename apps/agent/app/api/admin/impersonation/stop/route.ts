import {
  callBetterAuthAdminEndpoint,
  jsonError,
  jsonWithCookies,
  parseResponseMessage,
} from "@/admin/better-auth-proxy"
import { markLatestImpersonationAuditStopped } from "@/admin/impersonation"
import { getSessionFromHeaders } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const session = await getSessionFromHeaders(request.headers)
  if (!session) return jsonError("Authentication is required.", 401)

  const adminUserId = session.session.impersonatedBy
  if (!adminUserId) {
    return jsonError("You are not impersonating anyone.", 400)
  }

  const betterAuthResponse = await callBetterAuthAdminEndpoint(
    request,
    "stop-impersonating"
  )
  const bodyText = await betterAuthResponse.text()
  if (!betterAuthResponse.ok) {
    return jsonError(
      parseResponseMessage(bodyText, "Unable to stop impersonating."),
      betterAuthResponse.status
    )
  }

  await markLatestImpersonationAuditStopped({
    adminUserId,
    impersonationSessionId: session.session.id,
    targetUserId: session.user.id,
  })

  return jsonWithCookies(
    {
      ok: true,
      redirectTo: "/admin/users",
    },
    betterAuthResponse
  )
}
