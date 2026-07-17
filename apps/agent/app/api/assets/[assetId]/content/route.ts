import { AssetIdSchema } from "@workspace/agent-contracts"

import { rejectDisallowedAssetRequest } from "@/agent/lib/assets/origin"
import { getAssetContent } from "@/agent/lib/assets/store"

export const runtime = "nodejs"

export async function GET(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  const rejected = rejectDisallowedAssetRequest(request)
  if (rejected) return rejected

  const parsedId = AssetIdSchema.safeParse((await context.params).assetId)
  if (!parsedId.success) {
    return Response.json({ error: "Invalid asset ID." }, { status: 400 })
  }

  const url = new URL(request.url)
  const variant =
    url.searchParams.get("variant") === "thumbnail" ? "thumbnail" : "full"
  const result = await getAssetContent(parsedId.data, variant)
  if (!result) {
    return Response.json({ error: "Asset not found." }, { status: 404 })
  }

  return new Response(result.blob.stream, {
    headers: {
      "cache-control": "private, max-age=300, stale-while-revalidate=3600",
      "content-length": String(result.blob.blob.size),
      "content-security-policy":
        "default-src 'none'; img-src 'none'; style-src 'none'; sandbox",
      "content-type": result.contentType,
      "cross-origin-resource-policy": "same-origin",
      etag: result.blob.blob.etag,
      "x-content-type-options": "nosniff",
    },
  })
}
