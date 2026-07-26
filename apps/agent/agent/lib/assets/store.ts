import { del, get, put } from "@vercel/blob"
import { createHash } from "node:crypto"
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
import { and, eq, isNull } from "drizzle-orm"

import { designerAsset } from "@/db/auth-schema"
import { db } from "@/db/client"
import {
  createR2UploadIntent,
  createR2DownloadIntent,
  deleteR2Object,
  getAssetStorageMode,
  getR2AssetContentKey,
  getR2AssetQuarantineKey,
  getR2AssetThumbnailKey,
  getR2Object,
  putR2Object,
} from "@/storage/r2"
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

async function readBlobAssetManifest(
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

async function persistBlobNormalizedAsset(input: {
  assetId: AssetId
  bytes: Uint8Array
  name: string
  ownerId?: string
  source: DesignerAssetRef["source"]
}) {
  const existing = await readBlobAssetManifest(input.assetId, input.ownerId)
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

async function persistBlobVectorAsset(input: {
  assetId: AssetId
  height: number
  name: string
  ownerId?: string
  pathCount: number
  source: DesignerVectorAssetRef["source"]
  svg: string
  width: number
}) {
  const existing = await readBlobAssetManifest(input.assetId, input.ownerId)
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

async function finalizeBlobUploadedAsset(input: {
  assetId: AssetId
  name: string
  ownerId: string
  pathname: string
}) {
  const existing = await readBlobAssetManifest(input.assetId, input.ownerId)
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
  const asset = await persistBlobNormalizedAsset({
    assetId: input.assetId,
    bytes,
    name: input.name,
    ownerId: input.ownerId,
    source: { type: "upload" },
  })

  await del(input.pathname).catch(() => undefined)
  return asset
}

async function getBlobAssetContent(
  assetIdInput: AssetId | string,
  variant: "full" | "thumbnail",
  options: { ownerId?: string } = {}
) {
  const manifest = await readBlobAssetManifest(assetIdInput, options.ownerId)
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
    byteLength: blob.blob.size,
    contentType: variant === "thumbnail" ? "image/webp" : manifest.contentType,
    etag: blob.blob.etag,
    manifest: toPublicAsset(manifest),
    stream: blob.stream,
  }
}

async function deleteBlobAsset(
  assetIdInput: AssetId | string,
  options: { ownerId?: string } = {}
) {
  const assetId = AssetIdSchema.parse(assetIdInput)
  const manifest = await readBlobAssetManifest(assetId, options.ownerId)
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

const DURABLE_ASSET_EXPIRY = "2099-12-31T23:59:59.000Z"

async function readR2AssetManifest(
  assetIdInput: AssetId | string,
  ownerId?: string
): Promise<InternalAssetManifest | null> {
  if (!ownerId) return null
  const assetId = AssetIdSchema.parse(assetIdInput)
  const [asset] = await db
    .select()
    .from(designerAsset)
    .where(
      and(
        eq(designerAsset.id, assetId),
        eq(designerAsset.ownerId, ownerId),
        eq(designerAsset.status, "ready"),
        isNull(designerAsset.deletedAt)
      )
    )
    .limit(1)
  if (
    !asset ||
    !asset.contentKey ||
    !asset.thumbnailKey ||
    !asset.contentType ||
    !asset.byteLength ||
    !asset.width ||
    !asset.height ||
    !asset.source
  ) {
    return null
  }
  if (asset.kind === "vector") {
    return InternalVectorAssetManifestSchema.parse({
      assetId,
      byteLength: asset.byteLength,
      contentType: "image/svg+xml",
      createdAt: asset.createdAt.toISOString(),
      expiresAt: DURABLE_ASSET_EXPIRY,
      height: asset.height,
      kind: "vector",
      name: asset.name,
      ownerId,
      pathCount: asset.pathCount,
      source: asset.source,
      thumbnailPath: asset.thumbnailKey,
      vectorPath: asset.contentKey,
      width: asset.width,
    })
  }
  return InternalRasterAssetManifestSchema.parse({
    assetId,
    byteLength: asset.byteLength,
    contentType: "image/webp",
    createdAt: asset.createdAt.toISOString(),
    expiresAt: DURABLE_ASSET_EXPIRY,
    height: asset.height,
    imagePath: asset.contentKey,
    name: asset.name,
    ownerId,
    source: asset.source,
    thumbnailPath: asset.thumbnailKey,
    width: asset.width,
  })
}

async function persistR2NormalizedAsset(input: {
  assetId: AssetId
  bytes: Uint8Array
  name: string
  ownerId?: string
  source: DesignerAssetRef["source"]
}) {
  if (!input.ownerId) {
    throw new Error("Authenticated asset ownership is required.")
  }
  const existing = await readR2AssetManifest(input.assetId, input.ownerId)
  if (existing) {
    if (isVectorManifest(existing)) {
      throw new Error("The asset ID is already assigned to a vector asset.")
    }
    return toPublicRasterAsset(existing)
  }

  const normalized = await normalizeImage(input.bytes)
  const contentKey = getR2AssetContentKey(
    input.ownerId,
    input.assetId,
    "raster"
  )
  const thumbnailKey = getR2AssetThumbnailKey(input.ownerId, input.assetId)
  await Promise.all([
    putR2Object({
      body: normalized.data,
      contentType: "image/webp",
      key: contentKey,
    }),
    putR2Object({
      body: normalized.thumbnail,
      contentType: "image/webp",
      key: thumbnailKey,
    }),
  ])
  const [asset] = await db
    .insert(designerAsset)
    .values({
      byteLength: normalized.data.byteLength,
      contentKey,
      contentType: "image/webp",
      height: normalized.height,
      id: input.assetId,
      kind: "raster",
      name: sanitizeAssetName(input.name),
      ownerId: input.ownerId,
      source: input.source,
      status: "ready",
      thumbnailKey,
      updatedAt: new Date(),
      width: normalized.width,
    })
    .onConflictDoUpdate({
      target: designerAsset.id,
      setWhere: and(
        eq(designerAsset.ownerId, input.ownerId),
        eq(designerAsset.status, "quarantine")
      ),
      set: {
        byteLength: normalized.data.byteLength,
        contentKey,
        contentType: "image/webp",
        deletedAt: null,
        height: normalized.height,
        kind: "raster",
        name: sanitizeAssetName(input.name),
        source: input.source,
        status: "ready",
        thumbnailKey,
        updatedAt: new Date(),
        width: normalized.width,
      },
    })
    .returning()
  if (!asset) throw new Error("Asset persistence returned no row.")
  return DesignerAssetRefSchema.parse({
    assetId: asset.id,
    byteLength: asset.byteLength,
    contentType: "image/webp",
    createdAt: asset.createdAt.toISOString(),
    expiresAt: DURABLE_ASSET_EXPIRY,
    height: asset.height,
    name: asset.name,
    source: asset.source,
    width: asset.width,
  })
}

async function persistR2VectorAsset(input: {
  assetId: AssetId
  height: number
  name: string
  ownerId?: string
  pathCount: number
  source: DesignerVectorAssetRef["source"]
  svg: string
  width: number
}) {
  if (!input.ownerId) {
    throw new Error("Authenticated asset ownership is required.")
  }
  const existing = await readR2AssetManifest(input.assetId, input.ownerId)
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
  const contentKey = getR2AssetContentKey(
    input.ownerId,
    input.assetId,
    "vector"
  )
  const thumbnailKey = getR2AssetThumbnailKey(input.ownerId, input.assetId)
  await Promise.all([
    putR2Object({
      body: svgBytes,
      contentType: "image/svg+xml",
      key: contentKey,
    }),
    putR2Object({
      body: thumbnail,
      contentType: "image/webp",
      key: thumbnailKey,
    }),
  ])
  const [asset] = await db
    .insert(designerAsset)
    .values({
      byteLength: svgBytes.byteLength,
      contentKey,
      contentType: "image/svg+xml",
      height: Math.round(input.height),
      id: input.assetId,
      kind: "vector",
      name: sanitizeAssetName(input.name),
      ownerId: input.ownerId,
      pathCount: input.pathCount,
      source: input.source,
      status: "ready",
      thumbnailKey,
      updatedAt: new Date(),
      width: Math.round(input.width),
    })
    .onConflictDoUpdate({
      target: designerAsset.id,
      setWhere: eq(designerAsset.ownerId, input.ownerId),
      set: {
        byteLength: svgBytes.byteLength,
        contentKey,
        contentType: "image/svg+xml",
        deletedAt: null,
        height: Math.round(input.height),
        kind: "vector",
        name: sanitizeAssetName(input.name),
        pathCount: input.pathCount,
        source: input.source,
        status: "ready",
        thumbnailKey,
        updatedAt: new Date(),
        width: Math.round(input.width),
      },
    })
    .returning()
  if (!asset) throw new Error("Asset persistence returned no row.")
  return DesignerVectorAssetRefSchema.parse({
    assetId: asset.id,
    byteLength: asset.byteLength,
    contentType: "image/svg+xml",
    createdAt: asset.createdAt.toISOString(),
    expiresAt: DURABLE_ASSET_EXPIRY,
    height: asset.height,
    kind: "vector",
    name: asset.name,
    pathCount: asset.pathCount,
    source: asset.source,
    width: asset.width,
  })
}

export async function createDesignerAssetUploadIntent(input: {
  assetId: AssetId
  byteLength: number
  contentType: (typeof ALLOWED_UPLOAD_CONTENT_TYPES)[number]
  name: string
  ownerId: string
  sha256: string
}) {
  const quarantineKey = getR2AssetQuarantineKey(input.ownerId, input.assetId)
  const [pending] = await db
    .insert(designerAsset)
    .values({
      byteLength: input.byteLength,
      contentType: input.contentType,
      id: input.assetId,
      kind: "raster",
      name: sanitizeAssetName(input.name),
      ownerId: input.ownerId,
      quarantineKey,
      source: { sha256: input.sha256, type: "upload" },
      status: "quarantine",
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: designerAsset.id,
      setWhere: and(
        eq(designerAsset.ownerId, input.ownerId),
        eq(designerAsset.status, "quarantine")
      ),
      set: {
        byteLength: input.byteLength,
        contentType: input.contentType,
        name: sanitizeAssetName(input.name),
        quarantineKey,
        source: { sha256: input.sha256, type: "upload" },
        status: "quarantine",
        updatedAt: new Date(),
      },
    })
    .returning({ ownerId: designerAsset.ownerId })
  if (!pending || pending.ownerId !== input.ownerId) {
    throw new Error("The asset ID is not available.")
  }
  return {
    ...(await createR2UploadIntent({
      byteLength: input.byteLength,
      contentType: input.contentType,
      key: quarantineKey,
      sha256: input.sha256,
    })),
    pathname: quarantineKey,
  }
}

async function finalizeR2UploadedAsset(input: {
  assetId: AssetId
  name: string
  ownerId: string
  pathname: string
}) {
  const [pending] = await db
    .select()
    .from(designerAsset)
    .where(
      and(
        eq(designerAsset.id, input.assetId),
        eq(designerAsset.ownerId, input.ownerId),
        eq(designerAsset.status, "quarantine"),
        isNull(designerAsset.deletedAt)
      )
    )
    .limit(1)
  const expectedKey = getR2AssetQuarantineKey(input.ownerId, input.assetId)
  if (!pending || pending.quarantineKey !== expectedKey) {
    throw new Error("The uploaded image could not be found.")
  }
  if (input.pathname !== expectedKey) {
    throw new Error("The uploaded asset path is invalid.")
  }
  const object = await getR2Object(expectedKey)
  if (!object.Body) throw new Error("The uploaded image could not be found.")
  if (
    object.ContentLength !== pending.byteLength ||
    object.ContentType !== pending.contentType
  ) {
    throw new Error("The uploaded image metadata did not match the intent.")
  }
  const bytes = new Uint8Array(await object.Body.transformToByteArray())
  if (bytes.byteLength > MAX_ORIGINAL_IMAGE_BYTES) {
    throw new Error("Image exceeds the 10 MiB upload limit.")
  }
  const expectedSha256 =
    pending.source &&
    typeof pending.source.sha256 === "string" &&
    /^[0-9a-f]{64}$/.test(pending.source.sha256)
      ? pending.source.sha256
      : null
  if (
    !expectedSha256 ||
    createHash("sha256").update(bytes).digest("hex") !== expectedSha256
  ) {
    throw new Error("The uploaded image failed checksum verification.")
  }
  const asset = await persistR2NormalizedAsset({
    assetId: input.assetId,
    bytes,
    name: input.name,
    ownerId: input.ownerId,
    source: { type: "upload" },
  })
  await deleteR2Object(expectedKey).catch(() => undefined)
  return asset
}

async function getR2AssetContent(
  assetIdInput: AssetId | string,
  variant: "full" | "thumbnail",
  options: { ownerId?: string } = {}
) {
  const manifest = await readR2AssetManifest(assetIdInput, options.ownerId)
  if (!manifest) return null
  const key =
    variant === "thumbnail"
      ? manifest.thumbnailPath
      : isVectorManifest(manifest)
        ? manifest.vectorPath
        : manifest.imagePath
  const object = await getR2Object(key)
  if (!object.Body) return null
  const bytes = new Uint8Array(await object.Body.transformToByteArray())
  return {
    byteLength: bytes.byteLength,
    contentType: variant === "thumbnail" ? "image/webp" : manifest.contentType,
    etag: object.ETag ?? "",
    manifest: toPublicAsset(manifest),
    stream: new Blob([bytes]).stream(),
  }
}

async function deleteR2Asset(
  assetIdInput: AssetId | string,
  options: { ownerId?: string } = {}
) {
  if (!options.ownerId) return
  const manifest = await readR2AssetManifest(assetIdInput, options.ownerId)
  if (!manifest) return
  await Promise.all([
    deleteR2Object(
      isVectorManifest(manifest) ? manifest.vectorPath : manifest.imagePath
    ),
    deleteR2Object(manifest.thumbnailPath),
  ])
  await db
    .update(designerAsset)
    .set({ deletedAt: new Date(), status: "deleted", updatedAt: new Date() })
    .where(
      and(
        eq(designerAsset.id, AssetIdSchema.parse(assetIdInput)),
        eq(designerAsset.ownerId, options.ownerId)
      )
    )
}

export async function readAssetManifest(
  assetIdInput: AssetId | string,
  ownerId?: string
) {
  const mode = getAssetStorageMode()
  if (mode === "vercel") {
    return readBlobAssetManifest(assetIdInput, ownerId)
  }
  const r2 = await readR2AssetManifest(assetIdInput, ownerId)
  return (
    r2 ??
    (mode === "dual" ? readBlobAssetManifest(assetIdInput, ownerId) : null)
  )
}

export async function persistNormalizedAsset(
  input: Parameters<typeof persistBlobNormalizedAsset>[0]
) {
  const mode = getAssetStorageMode()
  if (mode === "r2") return persistR2NormalizedAsset(input)
  const blob = await persistBlobNormalizedAsset(input)
  if (mode === "dual") {
    void persistR2NormalizedAsset(input).catch(() => undefined)
  }
  return blob
}

export async function persistVectorAsset(
  input: Parameters<typeof persistBlobVectorAsset>[0]
) {
  const mode = getAssetStorageMode()
  if (mode === "r2") return persistR2VectorAsset(input)
  const blob = await persistBlobVectorAsset(input)
  if (mode === "dual") {
    void persistR2VectorAsset(input).catch(() => undefined)
  }
  return blob
}

export async function finalizeUploadedAsset(
  input: Parameters<typeof finalizeBlobUploadedAsset>[0]
) {
  const mode = getAssetStorageMode()
  if (mode === "r2") return finalizeR2UploadedAsset(input)
  const blob = await finalizeBlobUploadedAsset(input)
  if (mode === "dual") {
    const content = await getBlobAssetContent(input.assetId, "full", {
      ownerId: input.ownerId,
    })
    if (content) {
      const bytes = await readStreamWithLimit(
        content.stream,
        MAX_NORMALIZED_IMAGE_BYTES
      )
      void persistR2NormalizedAsset({
        assetId: input.assetId,
        bytes,
        name: input.name,
        ownerId: input.ownerId,
        source: { type: "upload" },
      }).catch(() => undefined)
    }
  }
  return blob
}

export async function getAssetContent(
  assetIdInput: AssetId | string,
  variant: "full" | "thumbnail",
  options: { ownerId?: string } = {}
) {
  const mode = getAssetStorageMode()
  if (mode === "vercel") {
    return getBlobAssetContent(assetIdInput, variant, options)
  }
  const r2 = await getR2AssetContent(assetIdInput, variant, options).catch(
    () => null
  )
  return (
    r2 ??
    (mode === "dual"
      ? getBlobAssetContent(assetIdInput, variant, options)
      : null)
  )
}

export async function getAssetDownloadIntent(
  assetIdInput: AssetId | string,
  variant: "full" | "thumbnail",
  options: { ownerId?: string } = {}
) {
  const mode = getAssetStorageMode()
  if (mode === "vercel") return null
  const manifest = await readR2AssetManifest(assetIdInput, options.ownerId)
  if (!manifest) return null
  const key =
    variant === "thumbnail"
      ? manifest.thumbnailPath
      : isVectorManifest(manifest)
        ? manifest.vectorPath
        : manifest.imagePath
  return {
    ...(await createR2DownloadIntent(key)),
    manifest: toPublicAsset(manifest),
  }
}

export async function deleteAsset(
  assetIdInput: AssetId | string,
  options: { ownerId?: string } = {}
) {
  const mode = getAssetStorageMode()
  if (mode === "r2") return deleteR2Asset(assetIdInput, options)
  await deleteBlobAsset(assetIdInput, options)
  if (mode === "dual") {
    await deleteR2Asset(assetIdInput, options).catch(() => undefined)
  }
}
