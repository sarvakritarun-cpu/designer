import { z } from "zod"

import { getAdminUser } from "@/admin/auth"
import {
  callBetterAuthAdminEndpoint,
  jsonError,
  jsonWithCookies,
  parseResponseMessage,
  sessionIdFromImpersonationPayload,
} from "@/admin/better-auth-proxy"
import {
  canImpersonateTarget,
  clientAddress,
  createImpersonationAudit,
  getImpersonationTarget,
  markImpersonationAuditFailed,
  markImpersonationAuditStarted,
} from "@/admin/impersonation"
import { getSessionFromHeaders } from "@/lib/auth-server"

export const runtime = "nodejs"

const startImpersonationSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, "A reason is required to impersonate a user.")
    .max(1_000, "Reason must be 1000 characters or less."),
  userId: z.string().trim().min(1, "A user is required."),
})

export async function POST(request: Request) {
  const input = startImpersonationSchema.safeParse(
    await request.json().catch(() => null)
  )
  if (!input.success) {
    return jsonError(
      input.error.issues[0]?.message ?? "Invalid impersonation request.",
      400
    )
  }

  const session = await getSessionFromHeaders(request.headers)
  if (!session) return jsonError("Authentication is required.", 401)

  const adminUser = await getAdminUser(session.user.id)
  if (!adminUser) return jsonError("Administrator access is required.", 403)

  const targetUser = await getImpersonationTarget(input.data.userId)
  if (!targetUser) return jsonError("User not found.", 404)

  const auditId = await createImpersonationAudit({
    adminUserEmail: adminUser.email,
    adminUserId: adminUser.id,
    ipAddress: clientAddress(request),
    reason: input.data.reason,
    targetUserEmail: targetUser.email,
    targetUserId: targetUser.id,
    userAgent: request.headers.get("user-agent"),
  })

  const targetError = canImpersonateTarget(adminUser.id, targetUser)
  if (targetError) {
    await markImpersonationAuditFailed(auditId, targetError)
    return jsonError(targetError, 400)
  }

  const betterAuthResponse = await callBetterAuthAdminEndpoint(
    request,
    "impersonate-user",
    { userId: targetUser.id }
  )
  const bodyText = await betterAuthResponse.text()
  if (!betterAuthResponse.ok) {
    const message = parseResponseMessage(
      bodyText,
      "Unable to impersonate this user."
    )
    await markImpersonationAuditFailed(auditId, message)
    return jsonError(message, betterAuthResponse.status)
  }

  await markImpersonationAuditStarted(
    auditId,
    sessionIdFromImpersonationPayload(bodyText)
  )

  return jsonWithCookies(
    {
      ok: true,
      redirectTo: "/design",
    },
    betterAuthResponse
  )
}
