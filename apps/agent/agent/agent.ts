import { defineAgent, defineDynamic } from "eve"

import {
  DESIGNER_MODEL_CONTEXT_WINDOW_TOKENS,
  DESIGNER_MODEL_ID,
  DESIGNER_MODEL_PROVIDER_OPTIONS,
  DESIGN_AGENT_LIMITS,
} from "./lib/config"
import {
  getDesignerDynamicModelSelection,
  getDesignerModelIdFromMessages,
} from "./lib/models"

export default defineAgent({
  limits: DESIGN_AGENT_LIMITS,
  model: defineDynamic({
    fallback: DESIGNER_MODEL_ID,
    events: {
      "step.started": (_event, ctx) =>
        getDesignerDynamicModelSelection(
          getDesignerModelIdFromMessages(ctx.messages)
        ),
    },
  }),
  modelContextWindowTokens: DESIGNER_MODEL_CONTEXT_WINDOW_TOKENS,
  modelOptions: {
    providerOptions: DESIGNER_MODEL_PROVIDER_OPTIONS,
  },
  reasoning: "provider-default",
})
