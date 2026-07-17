import { createHash } from "node:crypto"

import { get, put } from "@vercel/blob"
import { DesignerVectorAssetRefSchema } from "@workspace/agent-contracts"
import { z } from "zod"

const GenerationMarkerSchema = z.discriminatedUnion("status", [
  z.object({
    claimedAt: z.iso.datetime(),
    status: z.literal("in_progress"),
  }),
  z.object({
    asset: DesignerVectorAssetRefSchema,
    completedAt: z.iso.datetime(),
    status: z.literal("completed"),
  }),
  z.object({
    failedAt: z.iso.datetime(),
    status: z.literal("failed"),
  }),
])

type GenerationMarker = z.infer<typeof GenerationMarkerSchema>

function generationPath(sessionId: string, turnId: string) {
  const digest = createHash("sha256")
    .update(`${sessionId}\u0000${turnId}`)
    .digest("hex")
  return `designer-assets/vector-generation-guards/${digest}/marker.json`
}

async function readMarker(pathname: string): Promise<GenerationMarker | null> {
  const result = await get(pathname, { access: "private", useCache: false })
  if (!result || result.statusCode !== 200 || !result.stream) return null

  const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer())
  if (bytes.byteLength > 32 * 1024) {
    throw new Error("The vector generation guard is invalid.")
  }
  return GenerationMarkerSchema.parse(
    JSON.parse(new TextDecoder().decode(bytes))
  )
}

function blockedMarkerError(marker: GenerationMarker) {
  if (marker.status === "in_progress") {
    return new Error("Vector artwork is already being generated for this turn.")
  }
  return new Error(
    "Vector generation already failed in this turn and will not be retried automatically."
  )
}

export async function claimVectorGeneration(input: {
  sessionId: string
  turnId: string
}) {
  const pathname = generationPath(input.sessionId, input.turnId)
  const existing = await readMarker(pathname)
  if (existing?.status === "completed") {
    return { asset: existing.asset, pathname, replay: true as const }
  }
  if (existing) throw blockedMarkerError(existing)

  try {
    await put(
      pathname,
      JSON.stringify({
        claimedAt: new Date().toISOString(),
        status: "in_progress",
      }),
      {
        access: "private",
        allowOverwrite: false,
        contentType: "application/json",
      }
    )
  } catch (error) {
    const raced = await readMarker(pathname)
    if (raced?.status === "completed") {
      return { asset: raced.asset, pathname, replay: true as const }
    }
    if (raced) throw blockedMarkerError(raced)
    throw error
  }

  return { pathname, replay: false as const }
}

export async function completeVectorGeneration(
  pathname: string,
  asset: z.infer<typeof DesignerVectorAssetRefSchema>
) {
  await put(
    pathname,
    JSON.stringify({
      asset,
      completedAt: new Date().toISOString(),
      status: "completed",
    }),
    {
      access: "private",
      allowOverwrite: true,
      contentType: "application/json",
    }
  )
}

export async function failVectorGeneration(pathname: string) {
  await put(
    pathname,
    JSON.stringify({
      failedAt: new Date().toISOString(),
      status: "failed",
    }),
    {
      access: "private",
      allowOverwrite: true,
      contentType: "application/json",
    }
  ).catch(() => undefined)
}
