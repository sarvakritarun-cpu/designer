import { describe, expect, it } from "vitest"

import { parseEpochMilliseconds } from "./postgres-bridge"

describe("parseEpochMilliseconds", () => {
  it("accepts numeric Postgres results", () => {
    expect(parseEpochMilliseconds(1_784_742_720_000)).toBe(1_784_742_720_000)
  })

  it("accepts bigint results serialized as strings", () => {
    expect(parseEpochMilliseconds("1784742720000")).toBe(1_784_742_720_000)
  })

  it("rejects malformed timestamps", () => {
    expect(() => parseEpochMilliseconds("not-a-timestamp")).toThrow(
      "Bridge session returned an invalid timestamp."
    )
  })
})
