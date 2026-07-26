import { describe, expect, it } from "vitest"

import {
  DEFAULT_DESIGNER_MODEL_ID,
  type DesignerTurnContext,
} from "@workspace/agent-contracts"

import {
  createDesignerTurnContext,
  DESIGNER_SKILLS,
  getDesignerSkill,
  getDesignerSkillForPrompt,
} from "./designer-skills"

describe("Designer skills", () => {
  it("keeps catalog IDs and starter prompts unique", () => {
    expect(new Set(DESIGNER_SKILLS.map((skill) => skill.id)).size).toBe(
      DESIGNER_SKILLS.length
    )
    expect(new Set(DESIGNER_SKILLS.map((skill) => skill.prompt)).size).toBe(
      DESIGNER_SKILLS.length
    )
  })

  it("resolves skills by ID and starter prompt", () => {
    const logoSkill = getDesignerSkill("logo-design")

    expect(logoSkill?.title).toBe("Logo design")
    expect(getDesignerSkillForPrompt(logoSkill?.prompt ?? "")?.id).toBe(
      "logo-design"
    )
  })

  it("preserves required turn metadata and an explicit skill", () => {
    const baseContext = {
      kind: "designer-turn-context",
      modelSelection: { modelId: DEFAULT_DESIGNER_MODEL_ID },
      version: 1,
    } satisfies DesignerTurnContext

    expect(createDesignerTurnContext(baseContext)).toEqual(baseContext)
    expect(
      createDesignerTurnContext({
        ...baseContext,
        formatSelection: "youtube-thumbnail",
        graphicDesignSkill: "marketing-creative",
      })
    ).toEqual({
      ...baseContext,
      formatSelection: "youtube-thumbnail",
      graphicDesignSkill: "marketing-creative",
    })
  })
})
