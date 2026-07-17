import { proxyEveRequest } from "@agent/lib/eve-proxy"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type RouteContext = {
  params: Promise<{ path: string[] }>
}

async function handler(request: Request, context: RouteContext) {
  return proxyEveRequest(request, (await context.params).path)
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
