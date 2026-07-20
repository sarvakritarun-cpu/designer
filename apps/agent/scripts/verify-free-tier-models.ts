import { DESIGNER_MODEL_CATALOG } from "@workspace/agent-contracts"
import { z } from "zod"

const ModelListSchema = z.object({
  data: z.array(
    z.object({
      context_window: z.number().int().nonnegative().optional(),
      id: z.string(),
      tags: z.array(z.string()).default([]),
    })
  ),
})

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

async function main() {
  const [catalogResponse, modelListResponse] = await Promise.all([
    fetch("https://vercel.com/ai-gateway/models"),
    fetch("https://ai-gateway.vercel.sh/v1/models"),
  ])
  if (!catalogResponse.ok || !modelListResponse.ok) {
    throw new Error("Could not read the current Vercel AI Gateway catalog.")
  }

  const [catalogHtml, modelList] = await Promise.all([
    catalogResponse.text(),
    modelListResponse.json().then((value) => ModelListSchema.parse(value)),
  ])

  for (const configured of DESIGNER_MODEL_CATALOG) {
    const live = modelList.data.find(({ id }) => id === configured.id)
    if (!live) throw new Error(`${configured.id} is no longer in AI Gateway.`)
    if (live.context_window !== configured.contextWindowTokens) {
      throw new Error(
        `${configured.id} context window changed from ${configured.contextWindowTokens} to ${live.context_window ?? "unknown"}.`
      )
    }
    if (!live.tags.includes("tool-use")) {
      throw new Error(`${configured.id} no longer advertises tool use.`)
    }

    const availabilityPattern = new RegExp(
      `availableToFreeTier\\\\":(true|false)[\\s\\S]{0,1500}?model\\\\":\\\\"${escapeRegExp(configured.id)}`
    )
    const availability = catalogHtml.match(availabilityPattern)?.[1]
    if (availability !== "true") {
      throw new Error(
        `${configured.id} is not currently marked Free Tier by Vercel.`
      )
    }
  }

  console.log(
    `Verified ${DESIGNER_MODEL_CATALOG.length} Designer models against Vercel's current Free Tier catalog.`
  )
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
