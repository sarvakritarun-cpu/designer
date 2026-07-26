import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { auth, type AuthSession } from "./auth"

export async function getSessionFromHeaders(
  requestHeaders: Headers
): Promise<AuthSession | null> {
  return auth.api.getSession({
    headers: requestHeaders,
  })
}

export async function getSessionOrNull(): Promise<AuthSession | null> {
  return getSessionFromHeaders(await headers())
}

export async function requirePageAuth(): Promise<AuthSession> {
  const session = await getSessionOrNull()
  if (!session) redirect("/sign-in")

  return session
}

export async function requireAuthenticatedRequest(
  request: Request
): Promise<AuthSession | Response> {
  const session = await getSessionFromHeaders(request.headers)
  if (session) return session

  if (new URL(request.url).pathname.startsWith("/api/documents")) {
    return Response.json(
      {
        error: {
          code: "UNAUTHENTICATED",
          message: "Authentication is required.",
        },
      },
      { status: 401 }
    )
  }
  return Response.json(
    { error: "Authentication is required." },
    { status: 401 }
  )
}

export function isAuthResponse(
  value: AuthSession | Response
): value is Response {
  return value instanceof Response
}
