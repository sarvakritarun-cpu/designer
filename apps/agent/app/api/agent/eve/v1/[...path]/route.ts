import { proxyEveRequest } from "@agent/lib/eve-proxy"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type RouteContext = {
  params: Promise<{ path: string[] }>
}

async function handler(request: Request, context: RouteContext) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult

  return proxyEveRequest(request, (await context.params).path, fetch, {
    ownerId: authResult.user.id,
    userEmail: authResult.user.email,
    userName: authResult.user.name,
  })
}

export {
  handler as DELETE,
  handler as GET,
  handler as HEAD,
  handler as OPTIONS,
  handler as PATCH,
  handler as POST,
  handler as PUT,
}
