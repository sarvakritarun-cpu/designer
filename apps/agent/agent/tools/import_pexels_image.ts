import { DesignerAssetRefSchema } from "@workspace/agent-contracts"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { getDesignerSessionOwner } from "../lib/auth/session-owner"
import { isServerSecretConfigured } from "../lib/external-api"
import { importPexelsPhoto } from "../lib/pexels"

export default defineDynamic({
  events: {
    "session.started": () => {
      if (!isServerSecretConfigured("PEXELS_API_KEY")) return null

      return defineTool({
        description:
          "Import one selected Pexels photo into Designer's private asset store and return the asset ID required by set_image_fill_from_asset.",
        inputSchema: z.object({
          photoId: z.number().int().positive(),
        }),
        outputSchema: z.object({ asset: DesignerAssetRefSchema }),
        async execute({ photoId }, ctx) {
          const asset = await importPexelsPhoto({
            ownerId: getDesignerSessionOwner(ctx.session.id),
            photoId,
            signal: ctx.abortSignal,
          })
          return { asset }
        },
      })
    },
  },
})
