import { z } from "zod"

import { getRecraftVectorModel } from "./config"
import {
  createBoundedSignal,
  readJsonResponse,
  requiredServerSecret,
} from "./external-api"
import { canonicalizeVectorSvg, type CanonicalVector } from "./vector/svg"

const RECRAFT_VECTOR_ENDPOINT =
  "https://external.api.recraft.ai/v1/images/generations/vector"
const MAX_BASE64_RESPONSE_LENGTH = 1_500_000

const RecraftVectorResponseSchema = z.object({
  data: z
    .array(
      z.object({
        b64_json: z.string().min(1).max(MAX_BASE64_RESPONSE_LENGTH),
      })
    )
    .length(1),
})

type RecraftVectorAspectRatio = "1:1" | "3:4" | "4:3"

function parseHexColor(value: string) {
  const normalized = value.replace(/^#/, "")
  return {
    rgb: [
      Number.parseInt(normalized.slice(0, 2), 16),
      Number.parseInt(normalized.slice(2, 4), 16),
      Number.parseInt(normalized.slice(4, 6), 16),
    ],
  }
}

function decodeSvgBase64(value: string) {
  if (!/^[a-z0-9+/]+={0,2}$/i.test(value) || value.length % 4 !== 0) {
    throw new Error("Recraft returned an invalid vector payload.")
  }
  const bytes = Buffer.from(value, "base64")
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    throw new Error("Recraft returned a vector with invalid text encoding.")
  }
}

export async function generateRecraftVector(input: {
  artworkType: "icon" | "illustration" | "logo"
  aspectRatio: RecraftVectorAspectRatio
  palette?: string[]
  prompt: string
  seed: number
  signal: AbortSignal
}): Promise<CanonicalVector> {
  const apiKey = requiredServerSecret("RECRAFT_API_KEY")
  const response = await fetch(RECRAFT_VECTOR_ENDPOINT, {
    body: JSON.stringify({
      ...(input.palette?.length
        ? { controls: { colors: input.palette.map(parseHexColor) } }
        : {}),
      model: getRecraftVectorModel(),
      n: 1,
      prompt: [
        input.prompt,
        `Create one ${input.artworkType} as clean, editable vector artwork.`,
        "Use flat solid colors only. Do not use gradients, masks, clipping paths, filters, embedded images, text, or external resources. Keep the artwork under 120 paths.",
      ].join("\n"),
      random_seed: input.seed,
      response_format: "b64_json",
      size: input.aspectRatio,
    }),
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    method: "POST",
    signal: createBoundedSignal(input.signal, 60_000),
  })

  const parsed = RecraftVectorResponseSchema.parse(
    await readJsonResponse(response)
  )
  return canonicalizeVectorSvg(decodeSvgBase64(parsed.data[0].b64_json))
}
