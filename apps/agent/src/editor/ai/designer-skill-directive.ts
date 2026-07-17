import {
  unstable_defaultDirectiveFormatter,
  type AppendMessage,
  type ThreadUserMessagePart,
  type Unstable_DirectiveSegment,
} from "@assistant-ui/react"
import {
  GraphicDesignSkillIdSchema,
  type GraphicDesignSkillId,
} from "@workspace/agent-contracts"

import { getDesignerSkill } from "./designer-skills"

export const DESIGNER_SKILL_DIRECTIVE_TYPE = "command"

export function getDesignerSkillIdFromDirectiveSegment(
  segment: Unstable_DirectiveSegment
): GraphicDesignSkillId | null {
  if (
    segment.kind !== "mention" ||
    segment.type !== DESIGNER_SKILL_DIRECTIVE_TYPE
  ) {
    return null
  }

  const parsed = GraphicDesignSkillIdSchema.safeParse(segment.id)
  return parsed.success ? parsed.data : null
}

export function serializeDesignerSkillDirective(id: GraphicDesignSkillId) {
  const skill = getDesignerSkill(id)
  if (!skill) throw new Error(`Unknown Designer skill: ${id}`)

  return unstable_defaultDirectiveFormatter.serialize({
    id,
    label: skill.title,
    type: DESIGNER_SKILL_DIRECTIVE_TYPE,
  })
}

export function getDesignerSkillIdFromText(
  text: string
): GraphicDesignSkillId | null {
  for (const segment of unstable_defaultDirectiveFormatter.parse(text)) {
    const skillId = getDesignerSkillIdFromDirectiveSegment(segment)
    if (skillId) return skillId
  }
  return null
}

function serializeUnknownDirective(
  segment: Extract<Unstable_DirectiveSegment, { kind: "mention" }>
) {
  return unstable_defaultDirectiveFormatter.serialize({
    id: segment.id,
    label: segment.label,
    type: segment.type,
  })
}

export function stripDesignerSkillDirectives(text: string) {
  return unstable_defaultDirectiveFormatter
    .parse(text)
    .map((segment) => {
      if (segment.kind === "text") return segment.text
      return getDesignerSkillIdFromDirectiveSegment(segment)
        ? ""
        : serializeUnknownDirective(segment)
    })
    .join("")
    .trimStart()
}

export function addDesignerSkillDirective(
  message: AppendMessage,
  skillId: GraphicDesignSkillId | null | undefined
): AppendMessage {
  if (
    message.role !== "user" ||
    !skillId ||
    getDesignerSkillIdFromText(getAppendMessageText(message))
  ) {
    return message
  }

  const directive = serializeDesignerSkillDirective(skillId)
  const textIndex = message.content.findIndex((part) => part.type === "text")
  const content = [...message.content] as ThreadUserMessagePart[]

  if (textIndex === -1) {
    content.unshift({ text: directive, type: "text" })
  } else {
    const textPart = content[textIndex]
    if (textPart?.type === "text") {
      content[textIndex] = {
        ...textPart,
        text: `${directive}\n${textPart.text}`,
      }
    }
  }

  return { ...message, content } as AppendMessage
}

export function getAppendMessageText(message: AppendMessage) {
  return message.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n")
}
