import { handleUpload, type HandleUploadBody } from "@vercel/blob/client"
import { AssetIdSchema } from "@workspace/agent-contracts"
import { z } from "zod"

import {
  ALLOWED_UPLOAD_CONTENT_TYPES,
  getAssetQuarantinePrefix,
  MAX_ORIGINAL_IMAGE_BYTES,
} from "@/agent/lib/assets/constants"
import { rejectDisallowedAssetRequest } from "@/agent/lib/assets/origin"

export const runtime = "nodejs"

const ClientPayloadSchema = z.object({
  assetId: AssetIdSchema,
})

export async function POST(request: Request) {
  let body: HandleUploadBody
  try {
    body = (await request.json()) as HandleUploadBody
  } catch {
    return Response.json({ error: "Invalid upload request." }, { status: 400 })
  }

  if (body.type === "blob.generate-client-token") {
    const rejected = rejectDisallowedAssetRequest(request)
    if (rejected) return rejected
  }

  try {
    const result = await handleUpload({
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const payload = ClientPayloadSchema.parse(
          JSON.parse(clientPayload ?? "{}")
        )
        const prefix = getAssetQuarantinePrefix(payload.assetId)
        if (!pathname.startsWith(prefix) || pathname.includes("..")) {
          throw new Error("Invalid upload pathname.")
        }

        return {
          addRandomSuffix: false,
          allowedContentTypes: [...ALLOWED_UPLOAD_CONTENT_TYPES],
          allowOverwrite: false,
          maximumSizeInBytes: MAX_ORIGINAL_IMAGE_BYTES,
          tokenPayload: JSON.stringify(payload),
          validUntil: Date.now() + 10 * 60 * 1000,
        }
      },
      onUploadCompleted: async () => undefined,
      request,
    })

    return Response.json(result)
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
