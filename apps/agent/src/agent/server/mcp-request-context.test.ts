import { describe, expect, it } from "vitest"

import {
  getMcpRequestContext,
  parseMcpRoomId,
  runWithMcpRequestContext,
} from "./mcp-request-context"

describe("MCP request room context", () => {
  it("accepts only UUID room query values", () => {
    expect(
      parseMcpRoomId(
        new Request(
          "https://designer.test/mcp?room=9dc029ce-d777-4cc4-ac72-e732fff3798a"
        )
      )
    ).toBe("9dc029ce-d777-4cc4-ac72-e732fff3798a")
    expect(
      parseMcpRoomId(new Request("https://designer.test/mcp?room=public"))
    ).toBeNull()
  })

  it("isolates concurrent asynchronous room contexts", async () => {
    const read = (roomId: string, delay: number) =>
      runWithMcpRequestContext(
        {
          legacyDocumentId: null,
          legacyRoomId: roomId,
          mcpSessionId: null,
          oauthClientId: null,
          roomId,
          routingKey: null,
          scopes: [],
          userId: null,
        },
        async () => {
          await new Promise((resolve) => setTimeout(resolve, delay))
          return getMcpRequestContext().roomId
        }
      )

    await expect(
      Promise.all([
        read("9dc029ce-d777-4cc4-ac72-e732fff3798a", 5),
        read("43460bbd-f52c-47dc-ae00-18e882fae3a8", 0),
      ])
    ).resolves.toEqual([
      "9dc029ce-d777-4cc4-ac72-e732fff3798a",
      "43460bbd-f52c-47dc-ae00-18e882fae3a8",
    ])
  })
})
