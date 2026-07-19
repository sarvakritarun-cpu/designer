import { config } from "dotenv"
import { streamText } from "ai"
import { fileURLToPath } from "node:url"

config({
  path: fileURLToPath(new URL("../.env.local", import.meta.url)),
  quiet: true,
})

async function main() {
  if (!process.env.AI_GATEWAY_API_KEY?.trim()) {
    throw new Error("Missing AI_GATEWAY_API_KEY in apps/agent/.env.local.")
  }

  const { DESIGNER_MODEL_ID, DESIGNER_MODEL_PROVIDER_OPTIONS } =
    await import("../agent/lib/config")
  const result = streamText({
    model: DESIGNER_MODEL_ID,
    prompt: "Invent a new holiday and describe its traditions.",
    providerOptions: DESIGNER_MODEL_PROVIDER_OPTIONS,
  })

  for await (const textPart of result.textStream) {
    process.stdout.write(textPart)
  }

  console.log()
  console.log("Token usage:", await result.usage)
  console.log("Finish reason:", await result.finishReason)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
