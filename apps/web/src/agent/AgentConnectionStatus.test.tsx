// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { AgentBridgeContext } from "./context"
import { AgentConnectionStatus } from "./AgentConnectionStatus"

afterEach(cleanup)

describe("AgentConnectionStatus", () => {
  it("renders an accessible indicator without visible status text in compact mode", () => {
    render(
      <AgentBridgeContext.Provider
        value={{
          connectedAt: Date.now(),
          error: null,
          sessionId: "session-1",
          status: "connected",
        }}
      >
        <AgentConnectionStatus compact />
      </AgentBridgeContext.Provider>
    )

    expect(screen.getByRole("status", { name: "Agent connected" })).toBeTruthy()
    expect(screen.queryByText("Agent connected")).toBeNull()
  })
})
