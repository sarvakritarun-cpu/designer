// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react"
import { createEditor } from "@open-pencil/core/editor"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { DocumentStore } from "./document-store"

const ioMocks = vi.hoisted(() => ({
  capture: vi.fn(() => ({})),
  encode: vi.fn(() => Promise.resolve(Uint8Array.of(1, 2, 3))),
}))

vi.mock("./native-snapshot", () => ({
  captureNativeDocumentSnapshot: ioMocks.capture,
  encodeNativeDocumentSnapshot: ioMocks.encode,
}))

import { useDocumentPersistence } from "./use-document-persistence"

function storeWithSave(save = vi.fn(() => Promise.resolve())) {
  return {
    clear: vi.fn(),
    loadGenerations: vi.fn(),
    save,
  } as unknown as DocumentStore
}

async function advance(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

describe("useDocumentPersistence", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    Object.defineProperty(navigator, "storage", {
      configurable: true,
      value: { persist: vi.fn(() => Promise.resolve(true)) },
    })
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
  })

  it("autosaves graph mutations without waiting for the max interval", async () => {
    const editor = createEditor()
    const store = storeWithSave()
    const { unmount } = renderHook(() =>
      useDocumentPersistence({
        editor,
        store,
        initialDirty: false,
        preservePrevious: false,
      })
    )

    act(() => {
      editor.createShape("RECTANGLE", 10, 20, 100, 80)
    })
    await advance(99)
    expect(store.save).not.toHaveBeenCalled()

    await advance(1)
    expect(ioMocks.capture).toHaveBeenCalledWith(
      editor.graph,
      expect.objectContaining({ documentTitle: "Untitled" })
    )
    expect(store.save).toHaveBeenCalledTimes(1)
    unmount()
  })

  it("coalesces high-frequency viewport changes", async () => {
    const editor = createEditor()
    const store = storeWithSave()
    const { unmount } = renderHook(() =>
      useDocumentPersistence({
        editor,
        store,
        initialDirty: false,
        preservePrevious: false,
      })
    )

    act(() => {
      editor.zoomToLevel(1.1)
      editor.zoomToLevel(1.2)
      editor.zoomToLevel(1.3)
    })
    await advance(499)
    expect(store.save).not.toHaveBeenCalled()

    await advance(1)
    expect(store.save).toHaveBeenCalledTimes(1)
    unmount()
  })

  it("flushes pending work when the page is hidden", async () => {
    const editor = createEditor()
    const store = storeWithSave()
    const { unmount } = renderHook(() =>
      useDocumentPersistence({
        editor,
        store,
        initialDirty: false,
        preservePrevious: false,
      })
    )

    act(() => {
      editor.createShape("ELLIPSE", 0, 0, 40, 40)
      window.dispatchEvent(new PageTransitionEvent("pagehide"))
    })
    await advance(0)

    expect(store.save).toHaveBeenCalledTimes(1)
    unmount()
  })

  it("requests a browser confirmation while work remains unsaved", () => {
    const editor = createEditor()
    const store = storeWithSave()
    const { unmount } = renderHook(() =>
      useDocumentPersistence({
        editor,
        store,
        initialDirty: false,
        preservePrevious: false,
      })
    )

    act(() => {
      editor.createShape("RECTANGLE", 0, 0, 40, 40)
    })
    const event = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    unmount()
  })

  it("retries transient save failures without requiring another edit", async () => {
    const save = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("temporary IndexedDB failure"))
      .mockResolvedValueOnce()
    const editor = createEditor()
    const store = storeWithSave(save)
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const { unmount } = renderHook(() =>
      useDocumentPersistence({
        editor,
        store,
        initialDirty: false,
        preservePrevious: false,
      })
    )

    act(() => {
      editor.createShape("RECTANGLE", 0, 0, 40, 40)
    })
    await advance(100)
    expect(save).toHaveBeenCalledTimes(1)

    await advance(1_000)
    expect(save).toHaveBeenCalledTimes(2)
    expect(consoleError).toHaveBeenCalledTimes(1)
    unmount()
  })
})
