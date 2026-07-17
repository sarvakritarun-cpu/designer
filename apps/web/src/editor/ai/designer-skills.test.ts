import { describe, expect, it } from "vitest"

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

  it("omits empty context and preserves an explicit skill selection", () => {
    expect(createDesignerTurnContext({})).toBeUndefined()
    expect(
      createDesignerTurnContext({ graphicDesignSkill: "marketing-creative" })
    ).toEqual({ graphicDesignSkill: "marketing-creative" })
  })
})
