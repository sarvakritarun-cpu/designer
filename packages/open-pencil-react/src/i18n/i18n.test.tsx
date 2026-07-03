import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import {
  OpenPencilI18nProvider,
  useCommandMessages,
  useI18n,
  usePanelMessages,
} from "./context"

describe("OpenPencilI18nProvider", () => {
  it("returns default messages without a provider", () => {
    const { result } = renderHook(() => useCommandMessages())

    expect(result.current.undo).toBe("Undo")
  })

  it("supports message overrides", () => {
    const { result } = renderHook(() => useI18n(), {
      wrapper: ({ children }) => (
        <OpenPencilI18nProvider messages={{ commands: { undo: "Step back" } }}>
          {children}
        </OpenPencilI18nProvider>
      ),
    })

    expect(result.current.commands.undo).toBe("Step back")
    expect(result.current.commands.redo).toBe("Redo")
  })

  it("supports panel message overrides", () => {
    const { result } = renderHook(() => usePanelMessages(), {
      wrapper: ({ children }) => (
        <OpenPencilI18nProvider
          messages={{ panels: { inspector: "Properties" } }}
        >
          {children}
        </OpenPencilI18nProvider>
      ),
    })

    expect(result.current.inspector).toBe("Properties")
    expect(result.current.position).toBe("Position")
  })
})
