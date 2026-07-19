import { FinalizeDesignerAssetRequestSchema } from "@workspace/agent-contracts"

import { rejectDisallowedAssetRequest } from "@agent/lib/assets/origin"
import { finalizeUploadedAsset } from "@agent/lib/assets/store"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const runtime = "nodejs"
export const maxDuration = 60

export async function POST(request: Request) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult

  const rejected = rejectDisallowedAssetRequest(request)
  if (rejected) return rejected

  try {
    const input = FinalizeDesignerAssetRequestSchema.parse(await request.json())
    const asset = await finalizeUploadedAsset({
      ...input,
      ownerId: authResult.user.id,
    })
    return Response.json({ asset })
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "The image could not be prepared.",
      },
      { status: 400 }
    )
  }
}
