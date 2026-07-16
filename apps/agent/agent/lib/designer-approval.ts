import type {
  Approval,
  ApprovalContext,
  ApprovalStatus,
} from "eve/tools/approval"

export type DesignerApprovalRule =
  | {
      mode: "always"
      reason: string
    }
  | {
      mode: "conditional"
      reason: string
      requiresApproval: (
        input: Readonly<Record<string, unknown>> | undefined
      ) => boolean
    }

export type DesignerApprovalRules = Readonly<
  Record<string, DesignerApprovalRule>
>

/**
 * Designer MCP tools run automatically for the MVP. Add exact, reviewed rules
 * here when an operation needs human confirmation.
 */
export const DESIGNER_APPROVAL_RULES: DesignerApprovalRules = Object.freeze({})

export function getDesignerToolName(toolName: string) {
  const separatorIndex = toolName.lastIndexOf("__")
  return separatorIndex === -1
    ? toolName
    : toolName.slice(separatorIndex + "__".length)
}

export function decideDesignerToolApproval(
  context: Pick<ApprovalContext, "toolInput" | "toolName">,
  rules: DesignerApprovalRules = DESIGNER_APPROVAL_RULES
): ApprovalStatus {
  const rule = rules[getDesignerToolName(context.toolName)]

  if (!rule) {
    return "not-applicable"
  }

  if (rule.mode === "always") {
    return "user-approval"
  }

  return rule.requiresApproval(context.toolInput)
    ? "user-approval"
    : "not-applicable"
}

export const designerToolApproval: Approval = (context) =>
  decideDesignerToolApproval(context)
