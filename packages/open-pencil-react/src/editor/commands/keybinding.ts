import { shortcutPlatform, type ShortcutPlatform } from "./shortcut"

function eventMatchesCombo(
  event: KeyboardEvent,
  combo: string,
  platform: ShortcutPlatform
) {
  const parts = combo.split("+").filter(Boolean)
  const code = parts.at(-1)
  const modifiers = new Set(parts.slice(0, -1))
  const wantsMod = modifiers.has("$mod")
  const wantsCtrl = modifiers.has("Ctrl")
  const wantsAlt = modifiers.has("Alt")
  const wantsShift = modifiers.has("Shift")
  const modPressed = platform === "mac" ? event.metaKey : event.ctrlKey
  const unusedSystemModifier =
    platform === "mac" ? event.ctrlKey && !wantsCtrl : event.metaKey

  if (!code || event.code !== code) {
    return false
  }
  if (wantsMod !== modPressed) {
    return false
  }
  if (wantsCtrl !== event.ctrlKey && !(wantsMod && platform !== "mac")) {
    return false
  }
  if (wantsAlt !== event.altKey) {
    return false
  }
  if (wantsShift !== event.shiftKey) {
    return false
  }
  if (unusedSystemModifier) {
    return false
  }
  return true
}

export function matchesKeybinding(
  event: KeyboardEvent,
  keybinding: string | string[] | undefined,
  platform = shortcutPlatform()
) {
  if (!keybinding) {
    return false
  }

  const bindings = Array.isArray(keybinding) ? keybinding : [keybinding]
  return bindings.some((binding) => eventMatchesCombo(event, binding, platform))
}
