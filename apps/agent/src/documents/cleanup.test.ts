import { describe, expect, it } from "vitest"

import { selectRetainedVersionIds } from "./cleanup"

const NOW = new Date("2026-07-26T12:00:00.000Z")

function version(id: string, committedAt: string) {
  return { committedAt: new Date(committedAt), id }
}

describe("selectRetainedVersionIds", () => {
  it("keeps every version from the latest 24 hours", () => {
    const retained = selectRetainedVersionIds(
      [
        version("a", "2026-07-26T11:00:00.000Z"),
        version("b", "2026-07-25T12:00:00.000Z"),
      ],
      "a",
      NOW
    )

    expect([...retained]).toEqual(["a", "b"])
  })

  it("keeps the newest version per UTC hour and day", () => {
    const retained = selectRetainedVersionIds(
      [
        version("hour-new", "2026-07-24T10:55:00.000Z"),
        version("hour-old", "2026-07-24T10:05:00.000Z"),
        version("day-new", "2026-07-10T20:00:00.000Z"),
        version("day-old", "2026-07-10T08:00:00.000Z"),
      ],
      null,
      NOW
    )

    expect(retained.has("hour-new")).toBe(true)
    expect(retained.has("hour-old")).toBe(false)
    expect(retained.has("day-new")).toBe(true)
    expect(retained.has("day-old")).toBe(false)
  })

  it("always keeps the current head and removes old non-head versions", () => {
    const retained = selectRetainedVersionIds(
      [
        version("current", "2026-01-01T00:00:00.000Z"),
        version("expired", "2026-02-01T00:00:00.000Z"),
      ],
      "current",
      NOW
    )

    expect([...retained]).toEqual(["current"])
  })
})
