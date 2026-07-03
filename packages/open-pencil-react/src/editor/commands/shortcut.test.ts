import { describe, expect, it } from "vitest"

import { matchesKeybinding } from "./keybinding"
import { formatShortcut } from "./shortcut"

function keyEvent(code: string, init: KeyboardEventInit = {}) {
  return new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    code,
    ...init,
  })
}

describe("formatShortcut", () => {
  it("formats shortcuts for mac", () => {
    expect(formatShortcut("MOD+SHIFT+Z", "mac")).toBe("⇧⌘Z")
  })

  it("formats shortcuts for windows", () => {
    expect(formatShortcut("MOD+ALT+G", "windows")).toBe("Ctrl+Alt+G")
  })
})

describe("matchesKeybinding", () => {
  it("matches mod shortcuts by platform", () => {
    expect(
      matchesKeybinding(keyEvent("KeyZ", { metaKey: true }), "$mod+KeyZ", "mac")
    ).toBe(true)
    expect(
      matchesKeybinding(
        keyEvent("KeyZ", { ctrlKey: true }),
        "$mod+KeyZ",
        "windows"
      )
    ).toBe(true)
  })

  it("matches alternate bindings", () => {
    expect(
      matchesKeybinding(
        keyEvent("KeyY", { ctrlKey: true }),
        ["$mod+Shift+KeyZ", "$mod+KeyY"],
        "windows"
      )
    ).toBe(true)
  })

  it("does not match missing modifiers", () => {
    expect(matchesKeybinding(keyEvent("KeyZ"), "$mod+KeyZ", "mac")).toBe(false)
  })
})
