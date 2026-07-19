import {
  createAssetId,
  type DesignerAssetRef,
} from "@workspace/agent-contracts"
import { z } from "zod"

import { MAX_REMOTE_IMAGE_BYTES } from "./assets/constants"
import {
  persistNormalizedAsset,
  readImageResponseWithLimit,
} from "./assets/store"
import {
  createBoundedSignal,
  readJsonResponse,
  requiredServerSecret,
} from "./external-api"

const PEXELS_API_ORIGIN = "https://api.pexels.com"
const PEXELS_IMAGE_HOST = "images.pexels.com"

const PexelsPhotoSchema = z.object({
  alt: z.string().catch("Stock photo"),
  avg_color: z.string().nullable().catch(null),
  height: z.number().int().positive(),
  id: z.number().int().positive(),
  photographer: z.string().min(1),
  photographer_url: z.url(),
  src: z.object({
    large2x: z.url(),
    medium: z.url(),
  }),
  url: z.url(),
  width: z.number().int().positive(),
})

const PexelsSearchSchema = z.object({
  photos: z.array(PexelsPhotoSchema),
})

export type PexelsPhotoResult = {
  alt: string
  averageColor: string | null
  height: number
  pageUrl: string
  photoId: number
  photographer: string
  photographerUrl: string
  thumbnailUrl: string
  width: number
}

function pexelsHeaders() {
  return { Authorization: requiredServerSecret("PEXELS_API_KEY") }
}

function toPhotoResult(
  photo: z.infer<typeof PexelsPhotoSchema>
): PexelsPhotoResult {
  return {
    alt: photo.alt,
    averageColor: photo.avg_color,
    height: photo.height,
    pageUrl: photo.url,
    photoId: photo.id,
    photographer: photo.photographer,
    photographerUrl: photo.photographer_url,
    thumbnailUrl: photo.src.medium,
    width: photo.width,
  }
}

export async function searchPexelsPhotos(input: {
  color?: string
  limit: number
  orientation?: "landscape" | "portrait" | "square"
  query: string
  signal: AbortSignal
}) {
  const url = new URL("/v1/search", PEXELS_API_ORIGIN)
  url.searchParams.set("query", input.query)
  url.searchParams.set("per_page", String(input.limit))
  if (input.orientation) {
    url.searchParams.set("orientation", input.orientation)
  }
  if (input.color) {
    url.searchParams.set("color", input.color)
  }

  const response = await fetch(url, {
    headers: pexelsHeaders(),
    redirect: "error",
    signal: createBoundedSignal(input.signal),
  })
  const parsed = PexelsSearchSchema.parse(await readJsonResponse(response))
  return parsed.photos.map(toPhotoResult)
}

export async function importPexelsPhoto(input: {
  ownerId?: string
  photoId: number
  signal: AbortSignal
}): Promise<DesignerAssetRef> {
  const detailUrl = new URL(`/v1/photos/${input.photoId}`, PEXELS_API_ORIGIN)
  const detailResponse = await fetch(detailUrl, {
    headers: pexelsHeaders(),
    redirect: "error",
    signal: createBoundedSignal(input.signal),
  })
  const photo = PexelsPhotoSchema.parse(await readJsonResponse(detailResponse))
  const imageUrl = new URL(photo.src.large2x)
  if (
    imageUrl.protocol !== "https:" ||
    imageUrl.hostname !== PEXELS_IMAGE_HOST
  ) {
    throw new Error("Pexels returned an unapproved image URL.")
  }

  const imageResponse = await fetch(imageUrl, {
    redirect: "error",
    signal: createBoundedSignal(input.signal, 15_000),
  })
  const bytes = await readImageResponseWithLimit(
    imageResponse,
    MAX_REMOTE_IMAGE_BYTES
  )

  return persistNormalizedAsset({
    assetId: createAssetId(),
    bytes,
    name: photo.alt || `Pexels photo ${photo.id}`,
    ...(input.ownerId ? { ownerId: input.ownerId } : {}),
    source: {
      pageUrl: photo.url,
      photographer: photo.photographer,
      photographerUrl: photo.photographer_url,
      photoId: photo.id,
      type: "pexels",
    },
  })
}
