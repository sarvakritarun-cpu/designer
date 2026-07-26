import {
  DesignerAssetUploadIntentRequestSchema,
  DesignerAssetUploadIntentResponseSchema,
} from "@workspace/agent-contracts"

import { rejectDisallowedAssetRequest } from "@agent/lib/assets/origin"
import { createDesignerAssetUploadIntent } from "@agent/lib/assets/store"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"
import { getAssetStorageMode } from "@/storage/r2"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const authResult = await requireAuthenticatedRequest(request)
  if (isAuthResponse(authResult)) return authResult
  if (getAssetStorageMode() !== "r2") {
    return Response.json(
      { error: "R2 direct uploads are not active." },
      { status: 404 }
    )
  }
  const rejected = rejectDisallowedAssetRequest(request)
  if (rejected) return rejected

  try {
    const input = DesignerAssetUploadIntentRequestSchema.parse(
      await request.json()
    )
    return Response.json(
      DesignerAssetUploadIntentResponseSchema.parse(
        await createDesignerAssetUploadIntent({
          ...input,
          ownerId: authResult.user.id,
        })
      )
    )
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Could not start upload.",
      },
      { status: 400 }
    )
  }
}
