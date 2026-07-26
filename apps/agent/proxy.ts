import { getSessionCookie } from "better-auth/cookies"
import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"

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

function isPublicPath(pathname: string) {
  return (
    pathname === "/" ||
    PUBLIC_PATH_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    ) ||
    PUBLIC_FILE_PATTERN.test(pathname)
  )
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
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
  matcher: ["/((?!.*\\.).*)", "/api/:path*"],
}
