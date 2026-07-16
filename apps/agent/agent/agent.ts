import { openai } from "@ai-sdk/openai"
import { defineAgent } from "eve"

export default defineAgent({
  limits: {
    maxInputTokensPerSession: 200_000,
    maxOutputTokensPerSession: 20_000,
  },
  model: openai("gpt-5.4"),
  reasoning: "medium",
})
