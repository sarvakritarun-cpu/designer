import { createHash } from "node:crypto"

import { get, list } from "@vercel/blob"
import {
  AssetIdSchema,
  DesignerAssetRefSchema,
  DesignerAssetSourceSchema,
  DesignerVectorAssetRefSchema,
  DesignerVectorAssetSourceSchema,
} from "@workspace/agent-contracts"
import { z } from "zod"

import {
  persistNormalizedAsset,
  persistVectorAsset,
} from "../agent/lib/assets/store"

const LegacyManifestBaseSchema = z.object({
  assetId: AssetIdSchema,
  height: z.number().int().positive(),
  name: z.string().min(1),
  ownerId: z.string().min(1),
  width: z.number().int().positive(),
})

const LegacyManifestSchema = z.union([
  LegacyManifestBaseSchema.extend({
    imagePath: z.string().min(1),
    kind: z.undefined().optional(),
    source: DesignerAssetSourceSchema,
  }),
  LegacyManifestBaseSchema.extend({
    kind: z.literal("vector"),
    pathCount: z.number().int().positive(),
    source: DesignerVectorAssetSourceSchema,
    vectorPath: z.string().min(1),
  }),
])

function hashIdentifier(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 12)
}

async function streamBytes(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (!value) continue
    chunks.push(value)
    length += value.byteLength
  }
  const result = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.byteLength
  }
  return result
}

async function readBlobBytes(pathname: string) {
  const result = await get(pathname, { access: "private", useCache: false })
  if (!result || result.statusCode !== 200 || !result.stream) {
    throw new Error("Legacy asset object is missing.")
  }
  return streamBytes(result.stream)
}

async function migrateManifest(pathname: string, execute: boolean) {
  const manifestBytes = await readBlobBytes(pathname)
  const manifest = LegacyManifestSchema.parse(
    JSON.parse(new TextDecoder().decode(manifestBytes))
  )
  const identifier = hashIdentifier(`${manifest.ownerId}:${manifest.assetId}`)
  if (!execute) {
    return { identifier, status: "planned" as const }
  }

  if (manifest.kind === "vector") {
    const svg = new TextDecoder().decode(
      await readBlobBytes(manifest.vectorPath)
    )
    DesignerVectorAssetRefSchema.parse(
      await persistVectorAsset({
        assetId: manifest.assetId,
        height: manifest.height,
        name: manifest.name,
        ownerId: manifest.ownerId,
        pathCount: manifest.pathCount,
        source: manifest.source,
        svg,
        width: manifest.width,
      })
    )
  } else {
    DesignerAssetRefSchema.parse(
      await persistNormalizedAsset({
        assetId: manifest.assetId,
        bytes: await readBlobBytes(manifest.imagePath),
        name: manifest.name,
        ownerId: manifest.ownerId,
        source: manifest.source,
      })
    )
  }
  return { identifier, status: "migrated" as const }
}

async function main() {
  const execute = process.argv.includes("--execute")
  if (execute) process.env.ASSET_STORAGE_MODE = "r2"

  let cursor: string | undefined
  let failed = 0
  let migrated = 0
  let scanned = 0
  do {
    const page = await list({
      ...(cursor ? { cursor } : {}),
      limit: 1000,
      prefix: "designer-assets/users/",
    })
    for (const blob of page.blobs) {
      if (!blob.pathname.endsWith("/manifest.json")) continue
      scanned += 1
      try {
        const result = await migrateManifest(blob.pathname, execute)
        if (result.status === "migrated") migrated += 1
        console.info(
          JSON.stringify({
            asset: result.identifier,
            event: "asset_migration",
            result: result.status,
          })
        )
      } catch (error) {
        failed += 1
        console.error(
          JSON.stringify({
            event: "asset_migration",
            result: "failed",
            error:
              error instanceof Error
                ? error.message
                : "Unknown migration error",
          })
        )
      }
    }
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)

  console.info(
    JSON.stringify({
      event: "asset_migration_summary",
      execute,
      failed,
      migrated,
      scanned,
    })
  )
  if (failed) process.exitCode = 1
}

await main()
