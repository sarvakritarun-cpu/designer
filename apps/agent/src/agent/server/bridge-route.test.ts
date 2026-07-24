import { describe, expect, it } from "vitest"

import { BridgeRouteError, bridgeHeaders, readBridgeJson } from "./bridge-route"

describe("bridge route boundaries", () => {
  it("parses valid JSON and rejects malformed or oversized bodies", async () => {
    await expect(
      readBridgeJson(
        new Request("http://127.0.0.1/agent-bridge/auth", {
          body: JSON.stringify({ ok: true }),
          method: "POST",
        })
      )
    ).resolves.toEqual({ ok: true })

    await expect(
      readBridgeJson(
        new Request("http://127.0.0.1/agent-bridge/auth", {
          body: "{",
          method: "POST",
        })
      )
    ).rejects.toBeInstanceOf(BridgeRouteError)

    await expect(
      readBridgeJson(
        new Request("http://127.0.0.1/agent-bridge/auth", {
          headers: { "content-length": "1048577" },
          method: "POST",
        })
      )
    ).rejects.toMatchObject({ status: 413 })
  })

  it("allows bridge access from every origin without credentials", () => {
    const headers = bridgeHeaders()

    expect(headers.get("access-control-allow-origin")).toBe("*")
    expect(headers.has("access-control-allow-credentials")).toBe(false)
  })
})
