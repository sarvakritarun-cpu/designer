import { del, get, put } from "@vercel/blob"
import {
  AssetIdSchema,
  DesignerAssetRefSchema,
  DesignerVectorAssetRefSchema,
  type AssetId,
  type DesignerAssetRef,
  type DesignerStoredAssetRef,
  type DesignerVectorAssetRef,
} from "@workspace/agent-contracts"
import { z } from "zod"

import {
  ALLOWED_UPLOAD_CONTENT_TYPES,
  ASSET_RETENTION_DAYS,
  getAssetImagePath,
  getAssetManifestPath,
  getAssetQuarantinePrefix,
  getAssetThumbnailPath,
  getAssetVectorPath,
  MAX_IMAGE_EDGE,
  MAX_IMAGE_PIXELS,
  MAX_NORMALIZED_IMAGE_BYTES,
  MAX_ORIGINAL_IMAGE_BYTES,
  MAX_VECTOR_ASSET_BYTES,
} from "./constants"

const InternalRasterAssetManifestSchema = DesignerAssetRefSchema.extend({
  imagePath: z.string().min(1),
  ownerId: z.string().min(1).max(256).optional(),
  thumbnailPath: z.string().min(1),
})

const InternalVectorAssetManifestSchema = DesignerVectorAssetRefSchema.extend({
  ownerId: z.string().min(1).max(256).optional(),
  thumbnailPath: z.string().min(1),
  vectorPath: z.string().min(1),
})

const InternalAssetManifestSchema = z.union([
  InternalRasterAssetManifestSchema,
  InternalVectorAssetManifestSchema,
])

type InternalRasterAssetManifest = z.infer<
  typeof InternalRasterAssetManifestSchema
>
type InternalVectorAssetManifest = z.infer<
  typeof InternalVectorAssetManifestSchema
>
type InternalAssetManifest = z.infer<typeof InternalAssetManifestSchema>

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"])
type SharpFactory = typeof import("sharp")

let sharpLoader: Promise<SharpFactory> | null = null

async function getSharp() {
  sharpLoader ??= import("sharp").then((mod) => {
    const sharpModule = mod as unknown as { default?: SharpFactory }
    return sharpModule.default ?? (mod as unknown as SharpFactory)
  })
  return sharpLoader
}

function sanitizeAssetName(value: string) {
  const normalized = value
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 240)

  return normalized || "Image"
}

async function readStreamWithLimit(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number
) {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue

      total += value.byteLength
      if (total > maxBytes) {
        throw new Error("Image exceeds the allowed size.")
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const output = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.byteLength
  }

  return output
}

export async function readImageResponseWithLimit(
  response: Response,
  maxBytes: number
) {
  if (!response.ok || !response.body) {
    throw new Error(`Image provider returned status ${response.status}.`)
  }

  const declaredSize = Number(response.headers.get("content-length"))
  if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
    throw new Error("The remote image exceeds the allowed size.")
  }

  const contentType = response.headers.get("content-type")?.split(";", 1)[0]
  if (
    !contentType ||
    !ALLOWED_UPLOAD_CONTENT_TYPES.includes(
      contentType as (typeof ALLOWED_UPLOAD_CONTENT_TYPES)[number]
    )
  ) {
    throw new Error("The remote image type is not supported.")
  }

  return readStreamWithLimit(response.body, maxBytes)
}

async function normalizeImage(input: Uint8Array) {
  const sharp = await getSharp()
  const base = sharp(input, {
    animated: false,
    failOn: "error",
    limitInputPixels: MAX_IMAGE_PIXELS,
  })
  const metadata = await base.metadata()

  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
    throw new Error("Only JPEG, PNG, and WebP images are supported.")
  }
  if (!metadata.width || !metadata.height) {
    throw new Error("The image dimensions could not be read.")
  }
  if (metadata.width * metadata.height > MAX_IMAGE_PIXELS) {
    throw new Error("The image dimensions are too large.")
  }

  const render = (quality: number) =>
    sharp(input, {
      animated: false,
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
    })
      .rotate()
      .resize({
        fit: "inside",
        height: MAX_IMAGE_EDGE,
        width: MAX_IMAGE_EDGE,
        withoutEnlargement: true,
      })
      .webp({ effort: 4, quality, smartSubsample: true })
      .toBuffer({ resolveWithObject: true })

  let normalized = await render(90)
  if (normalized.data.byteLength > MAX_NORMALIZED_IMAGE_BYTES) {
    normalized = await render(80)
  }
  if (normalized.data.byteLength > MAX_NORMALIZED_IMAGE_BYTES) {
    normalized = await render(70)
  }
  if (normalized.data.byteLength > MAX_NORMALIZED_IMAGE_BYTES) {
    throw new Error("The normalized image is still too large.")
  }

  const thumbnail = await sharp(normalized.data)
    .resize({ fit: "inside", height: 320, width: 320 })
    .webp({ effort: 3, quality: 72 })
    .toBuffer()

  return {
    data: normalized.data,
    height: normalized.info.height,
    thumbnail,
    width: normalized.info.width,
  }
}

function isVectorManifest(
  manifest: InternalAssetManifest
): manifest is InternalVectorAssetManifest {
  return "kind" in manifest && manifest.kind === "vector"
}

function toPublicRasterAsset(
  manifest: InternalRasterAssetManifest
): DesignerAssetRef {
  return DesignerAssetRefSchema.parse(manifest)
}

function toPublicAsset(
  manifest: InternalAssetManifest
): DesignerStoredAssetRef {
  return isVectorManifest(manifest)
    ? DesignerVectorAssetRefSchema.parse(manifest)
    : toPublicRasterAsset(manifest)
}

export async function readAssetManifest(
  assetIdInput: AssetId | string,
  ownerId?: string
): Promise<InternalAssetManifest | null> {
  const assetId = AssetIdSchema.parse(assetIdInput)
  const result = await get(getAssetManifestPath(assetId, ownerId), {
    access: "private",
    useCache: true,
  })

  if (!result || result.statusCode !== 200 || !result.stream) {
    return null
  }

  const bytes = await readStreamWithLimit(result.stream, 32 * 1024)
  return InternalAssetManifestSchema.parse(
    JSON.parse(new TextDecoder().decode(bytes))
  )
}

export async function persistNormalizedAsset(input: {
  assetId: AssetId
  bytes: Uint8Array
  name: string
  ownerId?: string
  source: DesignerAssetRef["source"]
}) {
  const existing = await readAssetManifest(input.assetId, input.ownerId)
  if (existing) {
    if (isVectorManifest(existing)) {
      throw new Error("The asset ID is already assigned to a vector asset.")
    }
    return toPublicRasterAsset(existing)
  }

  const normalized = await normalizeImage(input.bytes)
  const imagePath = getAssetImagePath(input.assetId, input.ownerId)
  const thumbnailPath = getAssetThumbnailPath(input.assetId, input.ownerId)

  await Promise.all([
    put(imagePath, normalized.data, {
      access: "private",
      allowOverwrite: true,
      contentType: "image/webp",
    }),
    put(thumbnailPath, normalized.thumbnail, {
      access: "private",
      allowOverwrite: true,
      contentType: "image/webp",
    }),
  ])

  const createdAt = new Date()
  const expiresAt = new Date(
    createdAt.getTime() + ASSET_RETENTION_DAYS * 24 * 60 * 60 * 1000
  )
  const manifest = InternalRasterAssetManifestSchema.parse({
    assetId: input.assetId,
    byteLength: normalized.data.byteLength,
    contentType: "image/webp",
    createdAt: createdAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    height: normalized.height,
    imagePath,
    name: sanitizeAssetName(input.name),
    ...(input.ownerId ? { ownerId: input.ownerId } : {}),
    source: input.source,
    thumbnailPath,
    width: normalized.width,
  })

  await put(
    getAssetManifestPath(input.assetId, input.ownerId),
    JSON.stringify(manifest),
    {
      access: "private",
      allowOverwrite: true,
      contentType: "application/json",
    }
  )

  return toPublicRasterAsset(manifest)
}

export async function persistVectorAsset(input: {
  assetId: AssetId
  height: number
  name: string
  ownerId?: string
  pathCount: number
  source: DesignerVectorAssetRef["source"]
  svg: string
  width: number
}) {
  const existing = await readAssetManifest(input.assetId, input.ownerId)
  if (existing) {
    if (!isVectorManifest(existing)) {
      throw new Error("The asset ID is already assigned to a raster asset.")
    }
    return DesignerVectorAssetRefSchema.parse(existing)
  }

  const svgBytes = Buffer.from(input.svg, "utf8")
  if (svgBytes.byteLength > MAX_VECTOR_ASSET_BYTES) {
    throw new Error("The normalized vector exceeds the 1 MiB asset limit.")
  }

  const sharp = await getSharp()
  const thumbnail = await sharp(svgBytes, {
    density: 144,
    failOn: "error",
    limitInputPixels: MAX_IMAGE_PIXELS,
  })
    .resize({ fit: "inside", height: 640, width: 640 })
    .webp({ effort: 4, quality: 84, smartSubsample: true })
    .toBuffer()

  const vectorPath = getAssetVectorPath(input.assetId, input.ownerId)
  const thumbnailPath = getAssetThumbnailPath(input.assetId, input.ownerId)
  await Promise.all([
    put(vectorPath, svgBytes, {
      access: "private",
      allowOverwrite: true,
      contentType: "image/svg+xml",
    }),
    put(thumbnailPath, thumbnail, {
      access: "private",
      allowOverwrite: true,
      contentType: "image/webp",
    }),
  ])

  const createdAt = new Date()
  const expiresAt = new Date(
    createdAt.getTime() + ASSET_RETENTION_DAYS * 24 * 60 * 60 * 1000
  )
  const manifest = InternalVectorAssetManifestSchema.parse({
    assetId: input.assetId,
    byteLength: svgBytes.byteLength,
    contentType: "image/svg+xml",
    createdAt: createdAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    height: input.height,
    kind: "vector",
    name: sanitizeAssetName(input.name),
    ...(input.ownerId ? { ownerId: input.ownerId } : {}),
    pathCount: input.pathCount,
    source: input.source,
    thumbnailPath,
    vectorPath,
    width: input.width,
  })

  await put(
    getAssetManifestPath(input.assetId, input.ownerId),
    JSON.stringify(manifest),
    {
      access: "private",
      allowOverwrite: true,
      contentType: "application/json",
    }
  )

  return DesignerVectorAssetRefSchema.parse(manifest)
}

export async function finalizeUploadedAsset(input: {
  assetId: AssetId
  name: string
  ownerId: string
  pathname: string
}) {
  const existing = await readAssetManifest(input.assetId, input.ownerId)
  if (existing) {
    if (isVectorManifest(existing)) {
      throw new Error("The asset ID is already assigned to a vector asset.")
    }
    return toPublicRasterAsset(existing)
  }

  const expectedPrefix = getAssetQuarantinePrefix(input.assetId, input.ownerId)
  if (
    !input.pathname.startsWith(expectedPrefix) ||
    input.pathname.includes("..")
  ) {
    throw new Error("The uploaded asset path is invalid.")
  }

  const blob = await get(input.pathname, {
    access: "private",
    useCache: false,
  })
  if (!blob || blob.statusCode !== 200 || !blob.stream) {
    throw new Error("The uploaded image could not be found.")
  }
  if (blob.blob.size > MAX_ORIGINAL_IMAGE_BYTES) {
    throw new Error("Image exceeds the 10 MiB upload limit.")
  }
  if (
    !ALLOWED_UPLOAD_CONTENT_TYPES.includes(
      blob.blob.contentType as (typeof ALLOWED_UPLOAD_CONTENT_TYPES)[number]
    )
  ) {
    throw new Error("The uploaded image type is not supported.")
  }

  const bytes = await readStreamWithLimit(blob.stream, MAX_ORIGINAL_IMAGE_BYTES)
  const asset = await persistNormalizedAsset({
    assetId: input.assetId,
    bytes,
    name: input.name,
    ownerId: input.ownerId,
    source: { type: "upload" },
  })

  await del(input.pathname).catch(() => undefined)
  return asset
}

export async function getAssetContent(
  assetIdInput: AssetId | string,
  variant: "full" | "thumbnail",
  options: { ownerId?: string } = {}
) {
  const manifest = await readAssetManifest(assetIdInput, options.ownerId)
  if (!manifest) {
    return null
  }
  if (options.ownerId && manifest.ownerId !== options.ownerId) {
    return null
  }

  const pathname =
    variant === "thumbnail"
      ? manifest.thumbnailPath
      : isVectorManifest(manifest)
        ? manifest.vectorPath
        : manifest.imagePath
  const blob = await get(pathname, { access: "private", useCache: true })
  if (!blob || blob.statusCode !== 200 || !blob.stream) {
    return null
  }

  return {
    blob,
    contentType: variant === "thumbnail" ? "image/webp" : manifest.contentType,
    manifest: toPublicAsset(manifest),
  }
}

export async function deleteAsset(
  assetIdInput: AssetId | string,
  options: { ownerId?: string } = {}
) {
  const assetId = AssetIdSchema.parse(assetIdInput)
  const manifest = await readAssetManifest(assetId, options.ownerId)
  if (options.ownerId && manifest?.ownerId !== options.ownerId) return

  await del(
    manifest
      ? [
          isVectorManifest(manifest) ? manifest.vectorPath : manifest.imagePath,
          manifest.thumbnailPath,
          getAssetManifestPath(assetId, options.ownerId),
        ]
      : getAssetManifestPath(assetId, options.ownerId)
  )
}
