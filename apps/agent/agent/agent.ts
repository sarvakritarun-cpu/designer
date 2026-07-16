import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { defineAgent } from "eve"

import { getAgentModelDeployment, getAzureFoundryBaseUrl } from "./lib/config"

const azureFoundry = createOpenAICompatible({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: getAzureFoundryBaseUrl(),
  includeUsage: true,
  name: "azure-foundry",
})

export default defineAgent({
  limits: {
    maxInputTokensPerSession: 200_000,
    maxOutputTokensPerSession: 20_000,
  },
  model: azureFoundry.chatModel(getAgentModelDeployment()),
  modelContextWindowTokens: 262_144,
  reasoning: "provider-default",
})
