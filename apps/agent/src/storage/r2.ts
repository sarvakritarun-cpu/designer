import {
  CopyObjectCommand,
  DeleteObjectsCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  type PutObjectCommandInput,
  S3Client,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"

import type { DesignerDocumentCodec } from "@workspace/agent-contracts"

const UPLOAD_URL_TTL_SECONDS = 5 * 60
const DOWNLOAD_URL_TTL_SECONDS = 60

export type StorageMode = "indexeddb" | "dual" | "r2"
export type AssetStorageMode = "vercel" | "dual" | "r2"

export type R2Configuration = {
  accountId: string
  accessKeyId: string
  bucket: string
  endpoint: string
  forcePathStyle: boolean
  secretAccessKey: string
}

let cachedClient:
  { client: S3Client; configuration: R2Configuration } | undefined

function required(name: string, env: NodeJS.ProcessEnv) {
  const value = env[name]?.trim()
  if (!value) throw new Error(`${name} is required for R2 storage.`)
  return value
}

export function getDocumentStorageMode(
  env: NodeJS.ProcessEnv = process.env
): StorageMode {
  const value = env.DOCUMENT_STORAGE_MODE?.trim()
  if (value === "dual" || value === "r2" || value === "indexeddb") return value
  return "indexeddb"
}

export function nativeDocumentWritesEnabled(
  env: NodeJS.ProcessEnv = process.env,
  rolloutKey = ""
) {
  if (env.NATIVE_DOCUMENT_WRITES_ENABLED?.trim() === "0") return false
  const configuredPercent = env.NATIVE_DOCUMENT_WRITES_ROLLOUT_PERCENT?.trim()
  if (!configuredPercent) return true
  const percent = Number(configuredPercent)
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new Error(
      "NATIVE_DOCUMENT_WRITES_ROLLOUT_PERCENT must be between 0 and 100."
    )
  }
  if (percent === 0) return false
  if (percent === 100) return true
  if (!rolloutKey) return false

  let hash = 0x811c9dc5
  for (let index = 0; index < rolloutKey.length; index += 1) {
    hash ^= rolloutKey.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0) / 0x1_0000_0000 < percent / 100
}

export function getAssetStorageMode(
  env: NodeJS.ProcessEnv = process.env
): AssetStorageMode {
  const value = env.ASSET_STORAGE_MODE?.trim()
  if (value === "dual" || value === "r2" || value === "vercel") return value
  return "vercel"
}

export function readR2Configuration(
  env: NodeJS.ProcessEnv = process.env
): R2Configuration {
  const accountId = required("R2_ACCOUNT_ID", env)
  return {
    accountId,
    accessKeyId: required("R2_ACCESS_KEY_ID", env),
    bucket: required("R2_BUCKET_NAME", env),
    endpoint:
      env.R2_ENDPOINT?.trim() ||
      `https://${accountId}.r2.cloudflarestorage.com`,
    forcePathStyle: env.R2_FORCE_PATH_STYLE === "1",
    secretAccessKey: required("R2_SECRET_ACCESS_KEY", env),
  }
}

export function getR2Client(env: NodeJS.ProcessEnv = process.env): {
  bucket: string
  client: S3Client
} {
  const configuration = readR2Configuration(env)
  if (
    !cachedClient ||
    JSON.stringify(cachedClient.configuration) !== JSON.stringify(configuration)
  ) {
    cachedClient = {
      client: new S3Client({
        credentials: {
          accessKeyId: configuration.accessKeyId,
          secretAccessKey: configuration.secretAccessKey,
        },
        endpoint: configuration.endpoint,
        forcePathStyle: configuration.forcePathStyle,
        region: "auto",
      }),
      configuration,
    }
  }
  return { bucket: configuration.bucket, client: cachedClient.client }
}

function encodeSegment(value: string) {
  return encodeURIComponent(value)
}

export function getDocumentVersionObjectKey(
  ownerId: string,
  documentId: string,
  versionId: string,
  codec: DesignerDocumentCodec = "open-pencil-fig"
) {
  const extension = codec === "open-pencil-native-v1" ? "opd" : "fig"
  return `users/${encodeSegment(ownerId)}/documents/${encodeSegment(documentId)}/versions/${encodeSegment(versionId)}.${extension}`
}

export function getDocumentCodecContentType(codec: DesignerDocumentCodec) {
  return codec === "open-pencil-native-v1"
    ? "application/vnd.sarvakrit.designer+opds"
    : "application/octet-stream"
}

export function getR2AssetPrefix(ownerId: string, assetId: string) {
  return `users/${encodeSegment(ownerId)}/assets/${encodeSegment(assetId)}`
}

export function getR2AssetQuarantineKey(ownerId: string, assetId: string) {
  return `${getR2AssetPrefix(ownerId, assetId)}/quarantine/source`
}

export function getR2AssetContentKey(
  ownerId: string,
  assetId: string,
  kind: "raster" | "vector"
) {
  return `${getR2AssetPrefix(ownerId, assetId)}/${kind === "vector" ? "vector.svg" : "image.webp"}`
}

export function getR2AssetThumbnailKey(ownerId: string, assetId: string) {
  return `${getR2AssetPrefix(ownerId, assetId)}/thumbnail.webp`
}

export function hexSha256ToBase64(value: string) {
  return Buffer.from(value, "hex").toString("base64")
}

export function buildR2UploadCommandInput(input: {
  bucket: string
  contentType: string
  key: string
  sha256: string
}): PutObjectCommandInput {
  const checksum = hexSha256ToBase64(input.sha256)
  return {
    Bucket: input.bucket,
    ChecksumSHA256: checksum,
    ContentType: input.contentType,
    IfNoneMatch: "*",
    Key: input.key,
    Metadata: { sha256: input.sha256 },
  }
}

export function buildR2UploadHeaders(contentType: string, sha256: string) {
  return {
    "content-type": contentType,
    "if-none-match": "*",
    "x-amz-meta-sha256": sha256,
  }
}

export async function createR2UploadIntent(input: {
  byteLength: number
  contentType: string
  key: string
  sha256: string
}) {
  const { bucket, client } = getR2Client()
  const command = new PutObjectCommand(
    buildR2UploadCommandInput({
      bucket,
      contentType: input.contentType,
      key: input.key,
      sha256: input.sha256,
    })
  )
  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: UPLOAD_URL_TTL_SECONDS,
    unhoistableHeaders: new Set(["x-amz-meta-sha256"]),
  })
  return {
    expiresAt: new Date(
      Date.now() + UPLOAD_URL_TTL_SECONDS * 1000
    ).toISOString(),
    headers: buildR2UploadHeaders(input.contentType, input.sha256),
    uploadUrl,
  }
}

export async function createR2DownloadIntent(key: string) {
  const { bucket, client } = getR2Client()
  const downloadUrl = await getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn: DOWNLOAD_URL_TTL_SECONDS }
  )
  return {
    downloadUrl,
    expiresAt: new Date(
      Date.now() + DOWNLOAD_URL_TTL_SECONDS * 1000
    ).toISOString(),
  }
}

export async function headR2Object(key: string) {
  const { bucket, client } = getR2Client()
  return client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
}

export async function getR2Object(key: string) {
  const { bucket, client } = getR2Client()
  return client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
}

export async function putR2Object(input: {
  body: Uint8Array | string
  contentType: string
  key: string
}) {
  const { bucket, client } = getR2Client()
  return client.send(
    new PutObjectCommand({
      Body: input.body,
      Bucket: bucket,
      ContentType: input.contentType,
      Key: input.key,
    })
  )
}

export async function copyR2Object(sourceKey: string, destinationKey: string) {
  const { bucket, client } = getR2Client()
  return client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      CopySource: `${bucket}/${sourceKey}`,
      Key: destinationKey,
    })
  )
}

export async function deleteR2Object(key: string) {
  const { bucket, client } = getR2Client()
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
}

export async function deleteR2Objects(keys: readonly string[]) {
  if (keys.length === 0) return
  const { bucket, client } = getR2Client()
  for (let offset = 0; offset < keys.length; offset += 1000) {
    await client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: {
          Objects: keys.slice(offset, offset + 1000).map((Key) => ({ Key })),
          Quiet: true,
        },
      })
    )
  }
}

export async function listR2Objects(
  input: {
    continuationToken?: string
    maxKeys?: number
    prefix?: string
  } = {}
) {
  const { bucket, client } = getR2Client()
  return client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      ContinuationToken: input.continuationToken,
      MaxKeys: input.maxKeys ?? 100,
      Prefix: input.prefix,
    })
  )
}
