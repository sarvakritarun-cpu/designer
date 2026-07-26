import { describe, expect, it } from "vitest"

import {
  AGENT_MCP_TOOL_NAMES,
  createAgentMcpToolCatalog,
  getAgentMcpToolDefinition,
} from "../src/server"

describe("Agent MCP tool catalog", () => {
  it("is complete, unique, and ordered like the public tool contract", () => {
    const catalog = createAgentMcpToolCatalog()
    const names = catalog.map(({ name }) => name)

    expect(names.sort()).toEqual([...AGENT_MCP_TOOL_NAMES].sort())
    expect(new Set(names).size).toBe(41)
    expect(catalog).toHaveLength(41)
  })

  it("provides xMCP-compatible schema records for every tool", () => {
    for (const name of AGENT_MCP_TOOL_NAMES) {
      const definition = getAgentMcpToolDefinition(name)
      expect(definition.name).toBe(name)
      expect(definition.description.length).toBeGreaterThan(10)
      expect(["designer:read", "designer:write"]).toContain(
        definition.requiredScope
      )
      expect(
        definition.inputSchema === undefined ||
          (!Array.isArray(definition.inputSchema) &&
            typeof definition.inputSchema === "object")
      ).toBe(true)
      expect(
        definition.outputSchema === undefined ||
          (!Array.isArray(definition.outputSchema) &&
            typeof definition.outputSchema === "object")
      ).toBe(true)
    }
  })
})
