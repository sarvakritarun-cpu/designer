import { createOpenAI } from "@ai-sdk/openai"
import { defineAgent } from "eve"

import { getAgentModelDeployment, getAzureFoundryBaseUrl } from "./lib/config"

const azureFoundry = createOpenAI({
  baseURL: getAzureFoundryBaseUrl(),
  name: "azure-foundry",
})

export default defineAgent({
  limits: {
    maxInputTokensPerSession: 200_000,
    maxOutputTokensPerSession: 20_000,
  },
  model: azureFoundry.chat(getAgentModelDeployment()),
  modelContextWindowTokens: 262_144,
})
