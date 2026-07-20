import { DesignerAssetRefSchema } from "@workspace/agent-contracts"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { getDesignerSessionOwner } from "../lib/auth/session-owner"
import { isServerSecretConfigured } from "../lib/external-api"
import { importPexelsPhoto, searchPexelsPhotos } from "../lib/pexels"

export default defineDynamic({
  events: {
    "session.started": () => {
      if (!isServerSecretConfigured("PEXELS_API_KEY")) return null

      return defineTool({
        description:
          "Find one purposeful Pexels photo and import it directly into Designer's private asset store. Returns the asset ID required by set_image_fill_from_asset in a single call.",
        inputSchema: z.object({
          color: z.string().min(1).max(50).optional(),
          orientation: z.enum(["landscape", "portrait", "square"]).optional(),
          query: z.string().min(2).max(200),
        }),
        outputSchema: z.object({
          asset: DesignerAssetRefSchema,
          attribution: z.literal("Photos provided by Pexels"),
          photo: z.object({
            alt: z.string(),
            pageUrl: z.url(),
            photoId: z.number().int().positive(),
            photographer: z.string(),
            photographerUrl: z.url(),
          }),
          query: z.string(),
        }),
        async execute({ color, orientation, query }, ctx) {
          const [photo] = await searchPexelsPhotos({
            ...(color && { color }),
            limit: 1,
            ...(orientation && { orientation }),
            query,
            signal: ctx.abortSignal,
          })
          if (!photo) {
            throw new Error(`No Pexels photo matched “${query}”.`)
          }

          const asset = await importPexelsPhoto({
            ownerId: getDesignerSessionOwner(ctx.session.id),
            photoId: photo.photoId,
            signal: ctx.abortSignal,
          })

          return {
            asset,
            attribution: "Photos provided by Pexels" as const,
            photo: {
              alt: photo.alt,
              pageUrl: photo.pageUrl,
              photoId: photo.photoId,
              photographer: photo.photographer,
              photographerUrl: photo.photographerUrl,
            },
            query,
          }
        },
      })
    },
  },
})
