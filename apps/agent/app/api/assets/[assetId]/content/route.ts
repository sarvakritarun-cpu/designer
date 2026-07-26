import { AssetIdSchema } from "@workspace/agent-contracts"

import { rejectDisallowedAssetRequest } from "@agent/lib/assets/origin"
import { createAssetContentResponse } from "@agent/lib/assets/response"
import {
  getAssetContent,
  getAssetDownloadIntent,
} from "@agent/lib/assets/store"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function GET(
  request: Request,
  context: { params: Promise<{ assetId: string }> }
) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult

  const rejected = rejectDisallowedAssetRequest(request)
  if (rejected) return rejected

  const parsedId = AssetIdSchema.safeParse((await context.params).assetId)
  if (!parsedId.success) {
    return Response.json({ error: "Invalid asset ID." }, { status: 400 })
  }

  const url = new URL(request.url)
  const variant =
    url.searchParams.get("variant") === "thumbnail" ? "thumbnail" : "full"
  const download = await getAssetDownloadIntent(parsedId.data, variant, {
    ownerId: authResult.user.id,
  })
  if (download) {
    return Response.redirect(download.downloadUrl, 307)
  }

  const result = await getAssetContent(parsedId.data, variant, {
    ownerId: authResult.user.id,
  })
  if (!result) {
    return Response.json({ error: "Asset not found." }, { status: 404 })
  }

  return createAssetContentResponse({
    contentType: result.contentType,
    declaredSize: result.byteLength,
    etag: result.etag,
    stream: result.stream,
  })
}
