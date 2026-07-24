import { describe, expect, it } from "vitest"

import { bridgeTimestampToMs, serializeBridgeJson } from "./postgres-bridge"

describe("bridgeTimestampToMs", () => {
  it("converts Date values and raw Postgres timestamp strings", () => {
    const expected = Date.UTC(2026, 6, 24, 16, 41, 4, 312)

    expect(bridgeTimestampToMs(new Date(expected))).toBe(expected)
    expect(bridgeTimestampToMs("2026-07-24 16:41:04.312")).toBe(expected)
    expect(bridgeTimestampToMs("2026-07-24T16:41:04.312Z")).toBe(expected)
  })

  it("rejects invalid timestamps", () => {
    expect(() => bridgeTimestampToMs("not-a-timestamp")).toThrow(
      "Invalid bridge timestamp"
    )
  })
})

describe("serializeBridgeJson", () => {
  it("serializes bridge request parameters and responses before raw SQL binding", () => {
    expect(
      serializeBridgeJson({
        id: "request-1",
        result: { pages: [{ id: "page-1", name: "Cover" }] },
      })
    ).toBe(
      '{"id":"request-1","result":{"pages":[{"id":"page-1","name":"Cover"}]}}'
    )
  })

  it("rejects values that JSON cannot serialize", () => {
    expect(() => serializeBridgeJson(undefined)).toThrow(
      "Bridge JSON payload is not serializable"
    )
  })
})
