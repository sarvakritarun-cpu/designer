import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { isServerSecretConfigured } from "../lib/external-api"
import { searchPexelsPhotos } from "../lib/pexels"

export default defineDynamic({
  events: {
    "session.started": () => {
      if (!isServerSecretConfigured("PEXELS_API_KEY")) return null

      return defineTool({
        description:
          "Search Pexels for licensed stock photos when the design needs photography and the user did not supply an image. Prefer one strong focal image.",
        inputSchema: z.object({
          color: z.string().min(1).max(50).optional(),
          limit: z.number().int().min(1).max(8).default(6),
          orientation: z.enum(["landscape", "portrait", "square"]).optional(),
          query: z.string().min(2).max(200),
        }),
        outputSchema: z.object({
          attribution: z.literal("Photos provided by Pexels"),
          query: z.string(),
          results: z.array(
            z.object({
              alt: z.string(),
              averageColor: z.string().nullable(),
              height: z.number().int().positive(),
              pageUrl: z.url(),
              photoId: z.number().int().positive(),
              photographer: z.string(),
              photographerUrl: z.url(),
              thumbnailUrl: z.url(),
              width: z.number().int().positive(),
            })
          ),
        }),
        async execute({ color, limit, orientation, query }, ctx) {
          const results = await searchPexelsPhotos({
            ...(color && { color }),
            limit,
            ...(orientation && { orientation }),
            query,
            signal: ctx.abortSignal,
          })
          return {
            attribution: "Photos provided by Pexels" as const,
            query,
            results,
          }
        },
      })
    },
  },
})
