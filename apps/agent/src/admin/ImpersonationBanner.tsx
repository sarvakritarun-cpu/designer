import { getSessionCookie } from "better-auth/cookies"
import { eq } from "drizzle-orm"
import { headers } from "next/headers"

import { user } from "@/db/auth-schema"
import { db } from "@/db/client"
import { getSessionFromHeaders } from "@/lib/auth-server"

import { ImpersonationBannerClient } from "./ImpersonationBannerClient"

export async function ImpersonationBanner() {
  const requestHeaders = await headers()
  if (!getSessionCookie(requestHeaders)) return null

  const session = await getSessionFromHeaders(requestHeaders)
  const adminUserId = session?.session.impersonatedBy
  if (!session || !adminUserId) return null

  const [adminUser] = await db
    .select({
      email: user.email,
      name: user.name,
    })
    .from(user)
    .where(eq(user.id, adminUserId))
    .limit(1)

  const adminName = adminUser?.name.trim() || adminUser?.email || "An admin"
  const targetName = session.user.name.trim() || session.user.email

  return (
    <ImpersonationBannerClient adminName={adminName} targetName={targetName} />
  )
}
