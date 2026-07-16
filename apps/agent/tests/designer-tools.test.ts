import { describe, expect, it } from "vitest"

import designerConnection from "../agent/connections/designer"
import {
  decideDesignerToolApproval,
  getDesignerToolName,
  type DesignerApprovalRules,
} from "../agent/lib/designer-approval"

describe("Designer MCP connection", () => {
  it("discovers every tool exposed by the remote MCP server", () => {
    expect(designerConnection).not.toHaveProperty("tools")
  })

  it("keeps the centralized approval policy attached", () => {
    expect(designerConnection.approval).toBeTypeOf("function")
  })
})

describe("Designer MCP approval policy", () => {
  it("automatically allows every tool while the production rule map is empty", () => {
    expect(
      decideDesignerToolApproval({
        toolInput: { id: "node-1" },
        toolName: "designer__delete_node",
      })
    ).toBe("not-applicable")
  })

  it("normalizes qualified Eve connection tool names", () => {
    expect(getDesignerToolName("designer__render_design")).toBe("render_design")
    expect(getDesignerToolName("server_info")).toBe("server_info")
  })

  it("supports future unconditional and input-dependent approval rules", () => {
    const rules = {
      delete_node: {
        mode: "always",
        reason: "Deleting a node is destructive.",
      },
      render: {
        mode: "conditional",
        reason: "Replacing an existing design requires confirmation.",
        requiresApproval: (input) => typeof input?.replace_id === "string",
      },
    } satisfies DesignerApprovalRules

    expect(
      decideDesignerToolApproval(
        {
          toolInput: { id: "node-1" },
          toolName: "designer__delete_node",
        },
        rules
      )
    ).toBe("user-approval")
    expect(
      decideDesignerToolApproval(
        {
          toolInput: { replace_id: "frame-1" },
          toolName: "designer__render",
        },
        rules
      )
    ).toBe("user-approval")
    expect(
      decideDesignerToolApproval(
        {
          toolInput: { x: 0, y: 0 },
          toolName: "designer__render",
        },
        rules
      )
    ).toBe("not-applicable")
  })
})
