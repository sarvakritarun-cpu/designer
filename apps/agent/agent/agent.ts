import { defineAgent } from "eve"

import {
  DESIGNER_MODEL_CONTEXT_WINDOW_TOKENS,
  DESIGNER_MODEL_ID,
  DESIGNER_MODEL_PROVIDER_OPTIONS,
  DESIGN_AGENT_LIMITS,
} from "./lib/config"

export default defineAgent({
  limits: DESIGN_AGENT_LIMITS,
  model: DESIGNER_MODEL_ID,
  modelContextWindowTokens: DESIGNER_MODEL_CONTEXT_WINDOW_TOKENS,
  modelOptions: {
    providerOptions: DESIGNER_MODEL_PROVIDER_OPTIONS,
  },
  reasoning: "provider-default",
})
