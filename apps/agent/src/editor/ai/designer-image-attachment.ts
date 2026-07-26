import { upload } from "@vercel/blob/client"
import {
  DesignerAssetUploadIntentResponseSchema,
  FinalizeDesignerAssetResponseSchema,
  createAssetId,
  encodeDesignerAssetFilename,
  getDesignerAssetContentPath,
  type DesignerAssetRef,
} from "@workspace/agent-contracts"
import type { AttachmentAdapter, CompleteAttachment } from "@assistant-ui/react"

import { sha256Hex } from "@/editor/cloud/document-client"

const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const MAX_ATTACHMENTS_PER_TURN = 3

async function readResponseError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: unknown }
    return typeof body.error === "string" ? body.error : fallback
  } catch {
    return fallback
  }
}

async function blobToDataUrl(blob: Blob) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("Could not prepare image preview."))
    reader.onload = () => resolve(String(reader.result))
    reader.readAsDataURL(blob)
  })
}

async function blobBytes(blob: Blob) {
  return await new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("Could not read the image."))
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.readAsArrayBuffer(blob)
  })
}

async function uploadAssetToR2(input: { assetId: string; file: File }) {
  const bytes = await blobBytes(input.file)
  const intentResponse = await fetch("/api/assets/upload-intent", {
    body: JSON.stringify({
      assetId: input.assetId,
      byteLength: bytes.byteLength,
      contentType: input.file.type,
      name: input.file.name,
      sha256: await sha256Hex(bytes),
    }),
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    method: "POST",
  })
  if (intentResponse.status === 404) return null
  if (!intentResponse.ok) {
    throw new Error(
      await readResponseError(
        intentResponse,
        "The image upload could not start."
      )
    )
  }

  const intent = DesignerAssetUploadIntentResponseSchema.parse(
    await intentResponse.json()
  )
  const uploadResponse = await fetch(intent.uploadUrl, {
    body: bytes.slice().buffer,
    credentials: "omit",
    headers: intent.headers,
    method: "PUT",
  })
  if (!uploadResponse.ok && uploadResponse.status !== 412) {
    throw new Error("The image could not be uploaded.")
  }
  return intent.pathname
}

export class DesignerImageAttachmentAdapter implements AttachmentAdapter {
  readonly accept = "image/jpeg,image/png,image/webp"

  private readonly activeAssetIds = new Set<string>()
  private readonly assets = new Map<string, DesignerAssetRef>()

  constructor(private readonly options: { ownerId: string }) {}

  async *add({ file }: { file: File }) {
    if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
      throw new Error("Choose a JPEG, PNG, or WebP image.")
    }
    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      throw new Error("Images must be smaller than 10 MiB.")
    }
    if (this.activeAssetIds.size >= MAX_ATTACHMENTS_PER_TURN) {
      throw new Error("Attach at most three images per message.")
    }

    const assetId = createAssetId()
    this.activeAssetIds.add(assetId)

    yield {
      id: assetId,
      type: "image" as const,
      name: file.name,
      contentType: file.type,
      file,
      status: {
        type: "running" as const,
        reason: "uploading" as const,
        progress: 0,
      },
    }

    try {
      let pathname = await uploadAssetToR2({ assetId, file })
      if (!pathname) {
        pathname = `designer-assets/users/${encodeURIComponent(this.options.ownerId)}/${assetId}/quarantine/source`
        const uploaded = await upload(pathname, file, {
          access: "private",
          clientPayload: JSON.stringify({ assetId }),
          handleUploadUrl: "/api/assets/upload",
        })
        pathname = uploaded.pathname
      }

      const response = await fetch("/api/assets/finalize", {
        body: JSON.stringify({
          assetId,
          name: file.name,
          pathname,
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      })
      if (!response.ok) {
        throw new Error(
          await readResponseError(response, "The image could not be prepared.")
        )
      }

      const result = FinalizeDesignerAssetResponseSchema.parse(
        await response.json()
      )
      this.assets.set(assetId, result.asset)

      yield {
        id: assetId,
        type: "image" as const,
        name: result.asset.name,
        contentType: result.asset.contentType,
        file,
        status: {
          type: "requires-action" as const,
          reason: "composer-send" as const,
        },
      }
    } catch (error) {
      this.activeAssetIds.delete(assetId)
      throw error
    }
  }

  async send(attachment: Parameters<AttachmentAdapter["send"]>[0]) {
    const asset = this.assets.get(attachment.id)
    if (!asset) {
      throw new Error("This image is no longer available. Attach it again.")
    }

    const response = await fetch(
      getDesignerAssetContentPath(asset.assetId, "thumbnail"),
      { credentials: "same-origin" }
    )
    if (!response.ok) {
      throw new Error("Could not prepare the image for Designer AI.")
    }

    const previewDataUrl = await blobToDataUrl(await response.blob())
    this.activeAssetIds.delete(asset.assetId)

    return {
      id: asset.assetId,
      type: "image",
      name: asset.name,
      contentType: asset.contentType,
      status: { type: "complete" },
      content: [
        {
          type: "file",
          data: previewDataUrl,
          filename: encodeDesignerAssetFilename(asset.assetId, asset.name),
          mimeType: "image/webp",
        },
      ],
    } satisfies CompleteAttachment
  }

  async remove(attachment: Parameters<AttachmentAdapter["remove"]>[0]) {
    this.activeAssetIds.delete(attachment.id)
    const asset = this.assets.get(attachment.id)
    this.assets.delete(attachment.id)
    if (!asset) return

    await fetch(`/api/assets/${encodeURIComponent(asset.assetId)}`, {
      credentials: "same-origin",
      method: "DELETE",
    }).catch(() => undefined)
  }

  getAssetRefs(attachments: readonly CompleteAttachment[] | undefined) {
    if (!attachments) return []

    return attachments.flatMap((attachment) => {
      const asset = this.assets.get(attachment.id)
      return asset ? [asset] : []
    })
  }
}
