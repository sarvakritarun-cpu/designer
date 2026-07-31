import { eq } from "drizzle-orm"
import { notFound, redirect } from "next/navigation"

import { user } from "@/db/auth-schema"
import { db } from "@/db/client"
import { getBetterAuthAdminUserIds } from "@/lib/auth-env"
import { getSessionOrNull } from "@/lib/auth-server"

const ADMIN_SIGN_IN_URL = "/sign-in?callbackURL=%2Fadmin%2Fusers"

function hasAdminRole(role: string | null | undefined) {
  return role
    ?.split(",")
    .map((value) => value.trim())
    .includes("admin")
}

export function hasAdminAccess(
  userId: string,
  role: string | null | undefined,
  bootstrapUserIds: readonly string[] = getBetterAuthAdminUserIds()
) {
  return Boolean(hasAdminRole(role) || bootstrapUserIds.includes(userId))
}

export async function getAdminUser(userId: string) {
  const [currentUser] = await db
    .select({
      email: user.email,
      id: user.id,
      image: user.image,
      name: user.name,
      role: user.role,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)

  if (!currentUser || !hasAdminAccess(currentUser.id, currentUser.role)) {
    return null
  }

  return currentUser
}

export async function requireAdminPage() {
  const session = await getSessionOrNull()
  if (!session) redirect(ADMIN_SIGN_IN_URL)

  const currentUser = await getAdminUser(session.user.id)
  if (!currentUser) notFound()

  return currentUser
}
