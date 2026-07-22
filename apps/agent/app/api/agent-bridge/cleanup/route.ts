import { cleanupBridgeState } from "@/agent/server/postgres-bridge"

export const maxDuration = 60
export const runtime = "nodejs"

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json(
      { error: "Unauthorized." },
      { headers: { "cache-control": "no-store" }, status: 401 }
    )
  }
  return Response.json(await cleanupBridgeState(), {
    headers: { "cache-control": "no-store" },
  })
}
