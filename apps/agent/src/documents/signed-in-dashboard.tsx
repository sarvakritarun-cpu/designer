import { getSessionCookie } from "better-auth/cookies"
import { headers } from "next/headers"

import { getSessionOrNull } from "@/lib/auth-server"
import { getDocumentStorageMode } from "@/storage/r2"

import { DocumentDashboardPage } from "./DocumentDashboardPage"

/** The dashboard for a signed-in visitor, or null for everyone else. */
export async function signedInDashboard() {
  if (!getSessionCookie(await headers())) return null
  const session = await getSessionOrNull()
  if (!session || getDocumentStorageMode() === "indexeddb") return null
  return <DocumentDashboardPage user={session.user} />
}
