import { describe, expect, it } from "vitest"

import { canSendToDesignerAgent, EVE_AGENT_HOST } from "./assistant-config"

describe("assistant configuration", () => {
  it("uses the same-origin Eve proxy", () => {
    expect(EVE_AGENT_HOST).toBe("/api/agent")
  })

  it("only sends after the canvas bridge is connected", () => {
    expect(canSendToDesignerAgent("connected")).toBe(true)
    expect(canSendToDesignerAgent("connecting")).toBe(false)
    expect(canSendToDesignerAgent("error")).toBe(false)
    expect(canSendToDesignerAgent(undefined)).toBe(false)
  })
})
