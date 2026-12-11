import { getSessionCookie } from "better-auth/cookies"
import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

import { ACCOUNTS_AND_AI_ENABLED } from "@/lib/features"

// While accounts and AI are hidden, these pages lead to the editor...
const ACCOUNT_PAGE_PREFIXES = [
  "/admin",
  "/forgot-password",
  "/oauth",
  "/reset-password",
  "/sign-in",
  "/sign-up",
  "/verify-email",
] as const

// ...and these endpoints are closed.
const ACCOUNT_AND_AI_ENDPOINT_PREFIXES = [
  "/agent-bridge",
  "/api/admin",
  "/api/agent",
  "/api/agent-bridge",
  "/api/auth",
  "/mcp",
] as const

const PUBLIC_PATH_PREFIXES = [
  "/.well-known",
  "/agent-bridge",
  "/api/auth",
  "/api/assets/cleanup",
  "/forgot-password",
  "/health",
  "/mcp",
  "/reset-password",
  "/sign-in",
  "/sign-up",
  "/verify-email",
  "/_next",
] as const

const PUBLIC_FILE_PATTERN =
  /^\/(?:apple-touch-icon|favicon|favicon-96x96|site\.webmanifest|logo|Inter-|NotoNaskhArabic-|canvaskit)/

function matchesPrefix(pathname: string, prefixes: readonly string[]) {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

function isPublicPath(pathname: string) {
  return (
    pathname === "/" ||
    matchesPrefix(pathname, PUBLIC_PATH_PREFIXES) ||
    PUBLIC_FILE_PATTERN.test(pathname)
  )
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (!ACCOUNTS_AND_AI_ENABLED) {
    if (matchesPrefix(pathname, ACCOUNT_AND_AI_ENDPOINT_PREFIXES)) {
      return Response.json({ error: "Not found." }, { status: 404 })
    }
    if (
      matchesPrefix(pathname, ACCOUNT_PAGE_PREFIXES) ||
      pathname.startsWith("/design/")
    ) {
      return NextResponse.redirect(new URL("/design", request.url))
    }
    if (!pathname.startsWith("/api/")) return NextResponse.next()
  }
  if (isPublicPath(pathname)) {
    return NextResponse.next()
  }
  if (
    process.env.DESIGNER_E2E_BYPASS_AUTH === "1" &&
    pathname === "/design" &&
    request.nextUrl.searchParams.has("test")
  ) {
    return NextResponse.next()
  }

  const sessionCookie = getSessionCookie(request)
  if (sessionCookie) {
    return NextResponse.next()
  }

  if (pathname.startsWith("/api/")) {
    if (pathname.startsWith("/api/documents")) {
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

  const signInUrl = new URL("/sign-in", request.url)
  signInUrl.searchParams.set(
    "callbackURL",
    `${request.nextUrl.pathname}${request.nextUrl.search}`
  )
  return NextResponse.redirect(signInUrl)
}

export const config = {
  // The home page needs no checks, so it skips the proxy and is served from cache.
  matcher: ["/((?!.*\\.).+)", "/api/:path*"],
}
