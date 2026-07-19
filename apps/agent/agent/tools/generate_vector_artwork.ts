import { createHash, randomBytes } from "node:crypto"

import {
  createAssetId,
  DesignerVectorAssetRefSchema,
} from "@workspace/agent-contracts"
import { defineDynamic, defineTool } from "eve/tools"
import { z } from "zod"

import { persistVectorAsset } from "../lib/assets/store"
import { getDesignerSessionOwner } from "../lib/auth/session-owner"
import {
  areDesignerVectorToolsEnabled,
  validateDesignerVectorToolConfiguration,
} from "../lib/config"
import { generateRecraftVector } from "../lib/recraft"
import {
  claimVectorGeneration,
  completeVectorGeneration,
  failVectorGeneration,
} from "../lib/vector/generation-guard"

const InputSchema = z.object({
  artworkType: z.enum(["logo", "icon", "illustration"]),
  aspectRatio: z.enum(["1:1", "4:3", "3:4"]),
  name: z.string().min(1).max(80),
  palette: z
    .array(z.string().regex(/^#[0-9a-f]{6}$/i))
    .min(1)
    .max(6)
    .optional(),
  prompt: z.string().min(10).max(1200),
})

export default defineDynamic({
  events: {
    "session.started": () => {
      if (!areDesignerVectorToolsEnabled()) return null
      validateDesignerVectorToolConfiguration()

      return defineTool({
        description:
          "Generate one custom logo symbol, icon, mascot, or focal illustration as a private editable vector asset. This tool is REQUIRED exactly once when the selected logo-design skill is creating a new logo with a symbol, emblem, mascot, monogram, seal, or illustration. Skip it only for an explicitly typography-only wordmark or when preserving an existing logo symbol. Keep exact words as native canvas text. After generation, place the returned asset with import_svg_from_asset.",
        inputSchema: InputSchema,
        outputSchema: z.object({ asset: DesignerVectorAssetRefSchema }),
        async execute(input, ctx) {
          const claim = await claimVectorGeneration({
            sessionId: ctx.session.id,
            turnId: ctx.session.turn.id,
          })
          if (claim.replay) return { asset: claim.asset }

          try {
            const seed = randomBytes(4).readUInt32BE(0)
            const generated = await generateRecraftVector({
              ...input,
              seed,
              signal: ctx.abortSignal,
            })
            const promptHash = createHash("sha256")
              .update(input.prompt)
              .digest("hex")
            const asset = await persistVectorAsset({
              assetId: createAssetId(),
              height: generated.height,
              name: input.name,
              ownerId: getDesignerSessionOwner(ctx.session.id),
              pathCount: generated.pathCount,
              source: {
                model: "recraftv4_1_pro_vector",
                promptHash,
                seed,
                type: "recraft",
              },
              svg: generated.svg,
              width: generated.width,
            })
            await completeVectorGeneration(claim.pathname, asset)
            return { asset }
          } catch (error) {
            await failVectorGeneration(claim.pathname)
            throw error
          }
        },
      })
    },
  },
})
