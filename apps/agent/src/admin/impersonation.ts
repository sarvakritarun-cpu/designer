import { and, desc, eq } from "drizzle-orm"

import { adminImpersonationAudit, user } from "@/db/auth-schema"
import { db } from "@/db/client"

import { hasAdminAccess } from "./auth"

export type AdminImpersonationAuditStatus =
  "attempted" | "failed" | "started" | "stopped"

export type AdminImpersonationTarget = {
  banned: boolean
  email: string
  id: string
  name: string
  role: string
}

export function clientAddress(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    null
  )
}

export async function getImpersonationTarget(userId: string) {
  const [target] = await db
    .select({
      banned: user.banned,
      email: user.email,
      id: user.id,
      name: user.name,
      role: user.role,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)

  return target ?? null
}

export function canImpersonateTarget(
  adminUserId: string,
  target: AdminImpersonationTarget
) {
  if (adminUserId === target.id) {
    return "You cannot impersonate your own account."
  }
  if (hasAdminAccess(target.id, target.role)) {
    return "Administrator accounts cannot be impersonated."
  }
  return null
}

export async function createImpersonationAudit(input: {
  adminUserEmail: string
  adminUserId: string
  ipAddress: string | null
  reason: string
  targetUserEmail: string
  targetUserId: string
  userAgent: string | null
}) {
  const [audit] = await db
    .insert(adminImpersonationAudit)
    .values({
      adminUserEmail: input.adminUserEmail,
      adminUserId: input.adminUserId,
      ipAddress: input.ipAddress,
      reason: input.reason,
      status: "attempted",
      targetUserEmail: input.targetUserEmail,
      targetUserId: input.targetUserId,
      userAgent: input.userAgent,
    })
    .returning({ id: adminImpersonationAudit.id })

  return audit.id
}

export async function markImpersonationAuditStarted(
  auditId: string,
  sessionId: string | null
) {
  const now = new Date()
  await db
    .update(adminImpersonationAudit)
    .set({
      impersonationSessionId: sessionId,
      startedAt: now,
      status: "started",
      updatedAt: now,
    })
    .where(eq(adminImpersonationAudit.id, auditId))
}

export async function markImpersonationAuditFailed(
  auditId: string,
  failureMessage: string
) {
  await db
    .update(adminImpersonationAudit)
    .set({
      failureMessage: failureMessage.slice(0, 2_000),
      status: "failed",
      updatedAt: new Date(),
    })
    .where(eq(adminImpersonationAudit.id, auditId))
}

export async function markLatestImpersonationAuditStopped(input: {
  adminUserId: string
  impersonationSessionId: string | null
  targetUserId: string
}) {
  const predicates = [
    eq(adminImpersonationAudit.adminUserId, input.adminUserId),
    eq(adminImpersonationAudit.targetUserId, input.targetUserId),
    eq(adminImpersonationAudit.status, "started"),
  ]
  if (input.impersonationSessionId) {
    predicates.push(
      eq(
        adminImpersonationAudit.impersonationSessionId,
        input.impersonationSessionId
      )
    )
  }

  const [audit] = await db
    .select({ id: adminImpersonationAudit.id })
    .from(adminImpersonationAudit)
    .where(and(...predicates))
    .orderBy(desc(adminImpersonationAudit.createdAt))
    .limit(1)

  if (!audit) return

  const now = new Date()
  await db
    .update(adminImpersonationAudit)
    .set({
      status: "stopped",
      stoppedAt: now,
      updatedAt: now,
    })
    .where(eq(adminImpersonationAudit.id, audit.id))
}
