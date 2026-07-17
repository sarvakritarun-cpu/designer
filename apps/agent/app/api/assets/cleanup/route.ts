import { del, list } from "@vercel/blob"

import { ASSET_RETENTION_DAYS } from "@/agent/lib/assets/constants"

export const runtime = "nodejs"
export const maxDuration = 60

const MAX_DELETIONS_PER_RUN = 500
const QUARANTINE_RETENTION_MS = 24 * 60 * 60 * 1000

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 })
  }

  const now = Date.now()
  const assetRetentionMs = ASSET_RETENTION_DAYS * 24 * 60 * 60 * 1000
  const expiredPathnames: string[] = []
  let cursor: string | undefined

  do {
    const page = await list({
      ...(cursor ? { cursor } : {}),
      limit: Math.min(1000, MAX_DELETIONS_PER_RUN),
      prefix: "designer-assets/",
    })

    for (const blob of page.blobs) {
      const retentionMs = blob.pathname.includes("/quarantine/")
        ? QUARANTINE_RETENTION_MS
        : assetRetentionMs
      if (now - blob.uploadedAt.getTime() > retentionMs) {
        expiredPathnames.push(blob.pathname)
        if (expiredPathnames.length >= MAX_DELETIONS_PER_RUN) break
      }
    }

    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor && expiredPathnames.length < MAX_DELETIONS_PER_RUN)

  if (expiredPathnames.length) {
    await del(expiredPathnames)
  }

  return Response.json({ deleted: expiredPathnames.length })
}
