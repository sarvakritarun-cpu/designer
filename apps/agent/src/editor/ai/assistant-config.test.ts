import { describe, expect, it } from "vitest"

import {
  canSendToDesignerAgent,
  DESIGNER_MEDIA_ATTACHMENTS_ENABLED,
  EVE_AGENT_HOST,
} from "./assistant-config"

describe("assistant configuration", () => {
  it("uses the same-origin Eve proxy", () => {
    expect(EVE_AGENT_HOST).toBe("/api/agent")
  })

  it("keeps media attachments behind an explicit build flag", () => {
    expect(DESIGNER_MEDIA_ATTACHMENTS_ENABLED).toBe(false)
  })

  it("only sends after the canvas bridge is connected", () => {
    expect(canSendToDesignerAgent("connected")).toBe(true)
    expect(canSendToDesignerAgent("connecting")).toBe(false)
    expect(canSendToDesignerAgent("error")).toBe(false)
    expect(canSendToDesignerAgent(undefined)).toBe(false)
  })
})
