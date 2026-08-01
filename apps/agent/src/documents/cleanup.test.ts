import { describe, expect, it } from "vitest"

import { selectRetainedVersionIds } from "./cleanup"

const NOW = new Date("2026-07-26T12:00:00.000Z")

function version(
  id: string,
  committedAt: string,
  source:
    | "autosave"
    | "checkpoint"
    | "legacy_import"
    | "migration"
    | "restore" = "checkpoint"
) {
  return { committedAt: new Date(committedAt), id, source }
}

describe("selectRetainedVersionIds", () => {
  it("does not clean up rolling autosaves before one hour", () => {
    const retained = selectRetainedVersionIds(
      [
        version("newest", "2026-07-26T11:59:00.000Z", "autosave"),
        version("middle", "2026-07-26T11:58:00.000Z", "autosave"),
        version("oldest", "2026-07-26T11:57:00.000Z", "autosave"),
      ],
      "newest",
      NOW
    )

    expect(retained).toEqual(new Set(["newest", "middle", "oldest"]))
  })

  it("keeps the newest version in each five-minute window for 24 hours", () => {
    const retained = selectRetainedVersionIds(
      [
        version("a", "2026-07-26T10:00:00.000Z"),
        version("same-window", "2026-07-26T10:02:00.000Z"),
        version("b", "2026-07-25T12:00:00.000Z"),
      ],
      null,
      NOW
    )

    expect(retained.has("same-window")).toBe(true)
    expect(retained.has("a")).toBe(false)
    expect(retained.has("b")).toBe(true)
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

  it("keeps two rolling autosaves and migration or restore points for 30 days", () => {
    const retained = selectRetainedVersionIds(
      [
        version("auto-new", "2026-07-26T11:59:00.000Z", "autosave"),
        version("auto-previous", "2026-07-26T11:58:00.000Z", "autosave"),
        version("auto-old", "2026-06-01T00:00:00.000Z", "autosave"),
        version("migration", "2026-07-01T00:00:00.000Z", "migration"),
        version("restore", "2026-07-02T00:00:00.000Z", "restore"),
        version("legacy", "2025-07-02T00:00:00.000Z", "legacy_import"),
      ],
      "auto-new",
      NOW
    )

    expect(retained.has("auto-new")).toBe(true)
    expect(retained.has("auto-previous")).toBe(true)
    expect(retained.has("auto-old")).toBe(false)
    expect(retained.has("migration")).toBe(true)
    expect(retained.has("restore")).toBe(true)
    expect(retained.has("legacy")).toBe(true)
  })
})
