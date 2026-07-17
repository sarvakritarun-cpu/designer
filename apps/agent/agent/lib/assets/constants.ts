export const ALLOWED_UPLOAD_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const

export const MAX_ORIGINAL_IMAGE_BYTES = 10 * 1024 * 1024
export const MAX_REMOTE_IMAGE_BYTES = 15 * 1024 * 1024
export const MAX_NORMALIZED_IMAGE_BYTES = 4 * 1024 * 1024
export const MAX_VECTOR_ASSET_BYTES = 1024 * 1024
export const MAX_VECTOR_PATHS = 120
export const MAX_IMAGE_PIXELS = 36_000_000
export const MAX_IMAGE_EDGE = 4096
export const ASSET_RETENTION_DAYS = 30

export function getAssetPrefix(assetId: string) {
  return `designer-assets/${assetId}`
}

export function getAssetManifestPath(assetId: string) {
  return `${getAssetPrefix(assetId)}/manifest.json`
}

export function getAssetImagePath(assetId: string) {
  return `${getAssetPrefix(assetId)}/image.webp`
}

export function getAssetVectorPath(assetId: string) {
  return `${getAssetPrefix(assetId)}/vector.svg`
}

export function getAssetThumbnailPath(assetId: string) {
  return `${getAssetPrefix(assetId)}/thumbnail.webp`
}

export function getAssetQuarantinePrefix(assetId: string) {
  return `${getAssetPrefix(assetId)}/quarantine/`
}
