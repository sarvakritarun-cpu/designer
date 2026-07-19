import { AssetIdSchema } from "@workspace/agent-contracts"

import { rejectDisallowedAssetRequest } from "@agent/lib/assets/origin"
import { deleteAsset } from "@agent/lib/assets/store"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"

export async function DELETE(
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

  try {
    await deleteAsset(parsedId.data, { ownerId: authResult.user.id })
    return new Response(null, { status: 204 })
  } catch {
    return Response.json(
      { error: "Asset could not be removed." },
      { status: 500 }
    )
  }
}
