import { createOpenAI } from "@ai-sdk/openai"
import { DefaultAzureCredential, getBearerTokenProvider } from "@azure/identity"
import { defineAgent } from "eve"

import {
  DESIGN_AGENT_LIMITS,
  getAgentModelDeployment,
  getAzureFoundryApiKey,
  getAzureFoundryBaseUrl,
  getAzureFoundryTokenScope,
} from "./lib/config"
import { getAzureFoundryAuth } from "./lib/azure-foundry"

const configuredApiKey = getAzureFoundryApiKey()
const tokenProvider = configuredApiKey
  ? undefined
  : getBearerTokenProvider(
      new DefaultAzureCredential(),
      getAzureFoundryTokenScope()
    )
const azureFoundry = createOpenAI({
  ...getAzureFoundryAuth({ apiKey: configuredApiKey, tokenProvider }),
  baseURL: getAzureFoundryBaseUrl(),
  name: "azure-foundry",
})

export default defineAgent({
  limits: DESIGN_AGENT_LIMITS,
  model: azureFoundry.responses(getAgentModelDeployment()),
  modelContextWindowTokens: 262_144,
  reasoning: "provider-default",
})
