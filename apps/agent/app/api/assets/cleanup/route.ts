import { del, list } from "@vercel/blob"

import { runR2StorageCleanup } from "@/documents/cleanup"
import { getAssetStorageMode, getDocumentStorageMode } from "@/storage/r2"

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
  const expiredPathnames: string[] = []
  const assetMode = getAssetStorageMode()
  const documentMode = getDocumentStorageMode()

  if (assetMode !== "r2") {
    let cursor: string | undefined
    do {
      const page = await list({
        ...(cursor ? { cursor } : {}),
        limit: Math.min(1000, MAX_DELETIONS_PER_RUN),
        prefix: "designer-assets/",
      })

      for (const blob of page.blobs) {
        if (
          blob.pathname.includes("/quarantine/") &&
          now - blob.uploadedAt.getTime() > QUARANTINE_RETENTION_MS
        ) {
          expiredPathnames.push(blob.pathname)
          if (expiredPathnames.length >= MAX_DELETIONS_PER_RUN) break
        }
      }

      cursor = page.hasMore ? page.cursor : undefined
    } while (cursor && expiredPathnames.length < MAX_DELETIONS_PER_RUN)
  }

  if (expiredPathnames.length) {
    await del(expiredPathnames)
  }

  const r2 =
    assetMode !== "vercel" || documentMode !== "indexeddb"
      ? await runR2StorageCleanup()
      : null

  console.info(
    JSON.stringify({
      blobQuarantineObjects: expiredPathnames.length,
      event: "storage.cleanup",
      r2,
      resultClass: "completed",
    })
  )
  return Response.json({
    blobQuarantineObjects: expiredPathnames.length,
    r2,
  })
}
