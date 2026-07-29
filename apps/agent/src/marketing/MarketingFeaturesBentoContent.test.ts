import { describe, expect, it } from "vitest"

import {
  MARKETING_AGENT_INTEGRATIONS,
  MARKETING_BENTO_FEATURES,
} from "./MarketingFeaturesBentoContent"

describe("marketing feature bento content", () => {
  it("focuses the grid on five agent-native differentiators", () => {
    expect(MARKETING_BENTO_FEATURES.map(({ title }) => title)).toEqual([
      "Bring your own AI agent",
      "Skills for every creative task",
      "Your design system, built in",
      "A canvas agents can actually edit",
      "Human and agent, one workflow",
    ])
  })

  it("uses the verified Tech Stack Icons identifiers for agent logos", () => {
    expect(MARKETING_AGENT_INTEGRATIONS).toEqual([
      { icon: "claude", label: "Claude" },
      { icon: "openai", label: "Codex" },
      { icon: "cursor", label: "Cursor" },
      { icon: "copilotgithub", label: "Copilot" },
      { icon: "opencode", label: "OpenCode" },
    ])
  })

  it("keeps feature and integration labels unique", () => {
    const featureTitles = MARKETING_BENTO_FEATURES.map(({ title }) => title)
    const integrationLabels = MARKETING_AGENT_INTEGRATIONS.map(
      ({ label }) => label
    )

    expect(new Set(featureTitles).size).toBe(featureTitles.length)
    expect(new Set(integrationLabels).size).toBe(integrationLabels.length)
  })

  it("keeps the bento copy title-only", () => {
    expect(
      MARKETING_BENTO_FEATURES.every((feature) => !("description" in feature))
    ).toBe(true)
  })
})
