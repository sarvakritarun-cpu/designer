import type { AppendMessage } from "@assistant-ui/react"
import { describe, expect, it } from "vitest"

import {
  addDesignerSkillDirective,
  getAppendMessageText,
  getDesignerSkillIdFromText,
  serializeDesignerSkillDirective,
  stripDesignerSkillDirectives,
} from "./designer-skill-directive"

function appendMessage(text: string): AppendMessage {
  return {
    attachments: [],
    content: [{ text, type: "text" }],
    createdAt: new Date(),
    metadata: { custom: {} },
    parentId: null,
    role: "user",
    runConfig: undefined,
    sourceId: null,
  }
}

describe("Designer skill directives", () => {
  it("round trips a selected skill through Assistant UI directive syntax", () => {
    const directive = serializeDesignerSkillDirective("logo-design")

    expect(directive).toBe(":command[Logo design]{name=logo-design}")
    expect(
      getDesignerSkillIdFromText(`${directive}\nCreate a school logo`)
    ).toBe("logo-design")
  })

  it("adds one durable directive and keeps the visible prompt recoverable", () => {
    const enriched = addDesignerSkillDirective(
      appendMessage("Create a school logo"),
      "logo-design"
    )
    const enrichedAgain = addDesignerSkillDirective(enriched, "logo-design")
    const text = getAppendMessageText(enrichedAgain)

    expect(text.match(/:command\[/g)).toHaveLength(1)
    expect(stripDesignerSkillDirectives(text)).toBe("Create a school logo")
  })

  it("ignores unknown command directives when reconstructing skill context", () => {
    expect(
      getDesignerSkillIdFromText(":command[Unknown]{name=unknown-skill}")
    ).toBeNull()
    expect(
      stripDesignerSkillDirectives(
        ":command[Unknown]{name=unknown-skill}\nKeep this text"
      )
    ).toBe(":command[Unknown]{name=unknown-skill}\nKeep this text")
  })
})
