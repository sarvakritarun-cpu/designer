import { DesignerAssetRefSchema } from "@workspace/agent-contracts"
import { defineTool, disableTool } from "eve/tools"
import { z } from "zod"

import { areDesignerMediaToolsEnabled } from "../lib/config"
import { importPexelsPhoto } from "../lib/pexels"

const importPexelsImage = defineTool({
  description:
    "Import one selected Pexels photo into Designer's private asset store and return the asset ID required by set_image_fill_from_asset.",
  inputSchema: z.object({
    photoId: z.number().int().positive(),
  }),
  outputSchema: z.object({ asset: DesignerAssetRefSchema }),
  async execute({ photoId }, ctx) {
    const asset = await importPexelsPhoto({
      photoId,
      signal: ctx.abortSignal,
    })
    return { asset }
  },
})

export default areDesignerMediaToolsEnabled()
  ? importPexelsImage
  : disableTool()
