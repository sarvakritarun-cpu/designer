// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react"
import { createEditor } from "@open-pencil/core/editor"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const ioMocks = vi.hoisted(() => ({
  exportFigFile: vi.fn(() => Promise.resolve(Uint8Array.of(1, 2, 3))),
}))
const cloudMocks = vi.hoisted(() => ({
  save: vi.fn(),
  update: vi.fn(() => Promise.resolve()),
}))

vi.mock("@open-pencil/core/io/formats/fig", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@open-pencil/core/io/formats/fig")
  >()),
  exportFigFile: ioMocks.exportFigFile,
}))

vi.mock("./document-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./document-client")>()),
  saveCloudDocumentSnapshot: cloudMocks.save,
  updateCloudDocument: cloudMocks.update,
}))

import { useCloudDocumentPersistence } from "./use-cloud-document-persistence"

const credential = {
  clientId: "3af96ca1-b577-4555-aaf1-0f128107e5a7",
  leaseToken: "a".repeat(43),
}

function committed(revision: number) {
  return {
    committedAt: new Date().toISOString(),
    documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
    revision,
    versionId: crypto.randomUUID(),
  }
}

async function advance(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

describe("useCloudDocumentPersistence", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: true,
    })
  })

  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
  })

  it("coalesces edits into one cloud commit", async () => {
    cloudMocks.save.mockResolvedValue(committed(1))
    const editor = createEditor()
    const { unmount } = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Cloud design",
        dualWriteLegacy: false,
        editor,
        initialRevision: 0,
        onLeaseLost: vi.fn(),
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )

    act(() => {
      editor.createShape("RECTANGLE", 0, 0, 20, 20)
      editor.createShape("ELLIPSE", 10, 10, 20, 20)
    })
    await advance(1_499)
    expect(cloudMocks.save).not.toHaveBeenCalled()
    await advance(1)
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)
    unmount()
  })

  it("never overlaps uploads and schedules exactly one follow-up save", async () => {
    let resolveFirst: ((value: ReturnType<typeof committed>) => void) | null =
      null
    cloudMocks.save
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve
          })
      )
      .mockResolvedValueOnce(committed(2))
    const editor = createEditor()
    const { unmount } = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Cloud design",
        dualWriteLegacy: false,
        editor,
        initialRevision: 0,
        onLeaseLost: vi.fn(),
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )

    act(() => editor.createShape("RECTANGLE", 0, 0, 20, 20))
    await advance(1_500)
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)

    act(() => editor.createShape("ELLIPSE", 10, 10, 20, 20))
    await advance(1_500)
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveFirst?.(committed(1))
      await Promise.resolve()
    })
    await advance(3_000)
    expect(cloudMocks.save).toHaveBeenCalledTimes(2)
    unmount()
  })

  it("honors retry backoff after FIG export fails", async () => {
    ioMocks.exportFigFile
      .mockRejectedValueOnce(new Error("Unsupported font substitution"))
      .mockResolvedValue(Uint8Array.of(1, 2, 3))
    cloudMocks.save.mockResolvedValue(committed(1))
    const editor = createEditor()
    const { result, unmount } = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Cloud design",
        dualWriteLegacy: false,
        editor,
        initialRevision: 0,
        onLeaseLost: vi.fn(),
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )

    act(() => editor.createShape("TEXT", 0, 0, 120, 40))
    await advance(1_500)
    expect(ioMocks.exportFigFile).toHaveBeenCalledTimes(1)
    expect(cloudMocks.save).not.toHaveBeenCalled()
    expect(result.current.saveState).toBe("error")

    await advance(999)
    expect(ioMocks.exportFigFile).toHaveBeenCalledTimes(1)
    await advance(1)
    expect(ioMocks.exportFigFile).toHaveBeenCalledTimes(2)
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)
    expect(result.current.saveState).toBe("saved")
    unmount()
  })

  it("restarts the save debounce after a failed upload and new edit", async () => {
    cloudMocks.save
      .mockRejectedValueOnce(new Error("Upload failed"))
      .mockResolvedValueOnce(committed(1))
    const editor = createEditor()
    const { unmount } = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Cloud design",
        dualWriteLegacy: false,
        editor,
        initialRevision: 0,
        onLeaseLost: vi.fn(),
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )

    act(() => editor.createShape("RECTANGLE", 0, 0, 20, 20))
    await advance(1_500)
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)

    act(() => editor.createShape("ELLIPSE", 10, 10, 20, 20))
    await advance(999)
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)
    await advance(501)
    expect(cloudMocks.save).toHaveBeenCalledTimes(2)
    unmount()
  })

  it("keeps backoff when another flush is waiting on a failed upload", async () => {
    let rejectFirst: ((reason: Error) => void) | null = null
    cloudMocks.save
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectFirst = reject
          })
      )
      .mockResolvedValueOnce(committed(1))
    const editor = createEditor()
    const { unmount } = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Cloud design",
        dualWriteLegacy: false,
        editor,
        initialRevision: 0,
        onLeaseLost: vi.fn(),
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )

    act(() => editor.createShape("RECTANGLE", 0, 0, 20, 20))
    await advance(1_500)
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)

    act(() => editor.createShape("ELLIPSE", 10, 10, 20, 20))
    await advance(1_500)
    await act(async () => {
      rejectFirst?.(new Error("Upload failed"))
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)

    await advance(999)
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)
    await advance(1)
    expect(cloudMocks.save).toHaveBeenCalledTimes(2)
    unmount()
  })
})
