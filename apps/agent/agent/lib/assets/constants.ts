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

export function getOwnedAssetPrefix(assetId: string, ownerId: string) {
  return `designer-assets/users/${encodeURIComponent(ownerId)}/${assetId}`
}

function getStoragePrefix(assetId: string, ownerId?: string) {
  return ownerId
    ? getOwnedAssetPrefix(assetId, ownerId)
    : getAssetPrefix(assetId)
}

export function getAssetManifestPath(assetId: string, ownerId?: string) {
  return `${getStoragePrefix(assetId, ownerId)}/manifest.json`
}

export function getAssetImagePath(assetId: string, ownerId?: string) {
  return `${getStoragePrefix(assetId, ownerId)}/image.webp`
}

export function getAssetVectorPath(assetId: string, ownerId?: string) {
  return `${getStoragePrefix(assetId, ownerId)}/vector.svg`
}

export function getAssetThumbnailPath(assetId: string, ownerId?: string) {
  return `${getStoragePrefix(assetId, ownerId)}/thumbnail.webp`
}

export function getAssetQuarantinePrefix(assetId: string, ownerId?: string) {
  return `${getStoragePrefix(assetId, ownerId)}/quarantine/`
}
