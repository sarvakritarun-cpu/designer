import { createOpenAI } from "@ai-sdk/openai"
import { defineAgent } from "eve"

import {
  DESIGN_AGENT_LIMITS,
  getAgentModelDeployment,
  getAzureFoundryApiKey,
  getAzureFoundryBaseUrl,
} from "./lib/config"
import { getAzureFoundryAuth } from "./lib/azure-foundry"

const configuredApiKey = getAzureFoundryApiKey()
const azureFoundry = createOpenAI({
  ...getAzureFoundryAuth(configuredApiKey),
  baseURL: getAzureFoundryBaseUrl(),
  name: "azure-foundry",
})

export default defineAgent({
  limits: DESIGN_AGENT_LIMITS,
  model: azureFoundry.responses(getAgentModelDeployment()),
  modelContextWindowTokens: 262_144,
  modelOptions: {
    providerOptions: {
      "azure-foundry": {
        store: false,
      },
    },
  },
  reasoning: "provider-default",
})
