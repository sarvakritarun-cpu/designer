import { describe, expect, it } from "vitest"

import {
  BridgeRequestSchema,
  BridgeResponseSchema,
  DefaultServerInfo,
  ServerInfoSchema,
  createBridgeErrorResponse,
  createBridgeSuccessResponse,
} from "../src/bridge/protocol"

describe("agent MCP bridge protocol", () => {
  it("parses a valid bridge request", () => {
    const request = BridgeRequestSchema.parse({
      id: "req_1",
      method: "server.info",
      params: { verbose: true },
    })

    expect(request).toEqual({
      id: "req_1",
      method: "server.info",
      params: { verbose: true },
    })
  })

  it("rejects a bridge request without an id", () => {
    expect(() => BridgeRequestSchema.parse({ method: "server.info" })).toThrow()
  })

  it("parses success and error responses", () => {
    expect(
      BridgeResponseSchema.parse(
        createBridgeSuccessResponse("req_1", {
          ok: true,
        })
      )
    ).toEqual({ id: "req_1", ok: true, result: { ok: true } })

    expect(
      BridgeResponseSchema.parse(
        createBridgeErrorResponse("req_2", "INVALID_REQUEST", "Bad request")
      )
    ).toEqual({
      error: { code: "INVALID_REQUEST", message: "Bad request" },
      id: "req_2",
      ok: false,
    })
  })

  it("rejects a response that mixes result and error", () => {
    expect(() =>
      BridgeResponseSchema.parse({
        error: { code: "INVALID_REQUEST", message: "Bad request" },
        id: "req_1",
        ok: true,
        result: null,
      })
    ).toThrow()
  })

  it("parses default server info", () => {
    expect(ServerInfoSchema.parse(DefaultServerInfo)).toEqual(DefaultServerInfo)
  })
})
