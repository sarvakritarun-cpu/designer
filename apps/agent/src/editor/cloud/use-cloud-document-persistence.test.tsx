// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react"
import { createEditor } from "@open-pencil/core/editor"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const ioMocks = vi.hoisted(() => ({
  capture: vi.fn(() => ({})),
  encode: vi.fn(() => Promise.resolve(Uint8Array.of(1, 2, 3))),
}))
const cloudMocks = vi.hoisted(() => ({
  sha256: vi.fn(() => Promise.resolve("a".repeat(64))),
  save: vi.fn(),
  update: vi.fn(() => Promise.resolve()),
}))
const storeMocks = vi.hoisted(() => ({
  jobs: new Map<string, unknown>(),
}))

vi.mock("@/editor/persistence/native-snapshot", () => ({
  captureNativeDocumentSnapshot: ioMocks.capture,
  encodeNativeDocumentSnapshot: ioMocks.encode,
}))

vi.mock("@/editor/persistence/document-store", () => ({
  IndexedDbDocumentStore: class {
    async deleteCloudSaveJob(key: string) {
      storeMocks.jobs.delete(key)
    }

    async listCloudSaveJobs() {
      return [...storeMocks.jobs.values()]
    }

    async saveCloudMirror() {}

    async saveCloudSaveJob(job: { key: string }) {
      storeMocks.jobs.set(job.key, job)
    }
  },
}))

vi.mock("./document-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./document-client")>()),
  saveCloudDocumentSnapshot: cloudMocks.save,
  sha256Hex: cloudMocks.sha256,
  updateCloudDocument: cloudMocks.update,
}))

import { CloudDocumentError } from "./document-client"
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
    storeMocks.jobs.clear()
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
        editor,
        initialCodec: null,
        initialRevision: 0,
        onConflict: vi.fn(),
        onLeaseLost: vi.fn(),
        ownerId: "user-1",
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
        editor,
        initialCodec: null,
        initialRevision: 0,
        onConflict: vi.fn(),
        onLeaseLost: vi.fn(),
        ownerId: "user-1",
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

  it("honors retry backoff after native encoding fails", async () => {
    ioMocks.encode
      .mockRejectedValueOnce(new Error("Unsupported font substitution"))
      .mockResolvedValue(Uint8Array.of(1, 2, 3))
    cloudMocks.save.mockResolvedValue(committed(1))
    const editor = createEditor()
    const { result, unmount } = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Cloud design",
        editor,
        initialCodec: null,
        initialRevision: 0,
        onConflict: vi.fn(),
        onLeaseLost: vi.fn(),
        ownerId: "user-1",
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )

    act(() => editor.createShape("TEXT", 0, 0, 120, 40))
    await advance(100)
    expect(ioMocks.encode).toHaveBeenCalledTimes(1)
    expect(cloudMocks.save).not.toHaveBeenCalled()
    expect(result.current.saveState).toBe("error")

    await advance(999)
    expect(ioMocks.encode).toHaveBeenCalledTimes(1)
    await advance(401)
    expect(ioMocks.encode).toHaveBeenCalledTimes(2)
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
        editor,
        initialCodec: null,
        initialRevision: 0,
        onConflict: vi.fn(),
        onLeaseLost: vi.fn(),
        ownerId: "user-1",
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
    expect(cloudMocks.save).toHaveBeenCalledTimes(3)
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
        editor,
        initialCodec: null,
        initialRevision: 0,
        onConflict: vi.fn(),
        onLeaseLost: vi.fn(),
        ownerId: "user-1",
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
    expect(cloudMocks.save).toHaveBeenCalledTimes(3)
    unmount()
  })

  it("retries a lost commit response with the same save identity and payload", async () => {
    cloudMocks.save
      .mockRejectedValueOnce(new Error("Commit response was lost"))
      .mockResolvedValueOnce(committed(1))
    const editor = createEditor()
    const { unmount } = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Cloud design",
        editor,
        initialCodec: null,
        initialRevision: 0,
        onConflict: vi.fn(),
        onLeaseLost: vi.fn(),
        ownerId: "user-1",
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )

    act(() => editor.createShape("RECTANGLE", 0, 0, 20, 20))
    await advance(1_500)
    await advance(1_000)

    expect(cloudMocks.save).toHaveBeenCalledTimes(2)
    const first = cloudMocks.save.mock.calls[0]?.[0]
    const retry = cloudMocks.save.mock.calls[1]?.[0]
    expect(retry.clientSaveId).toBe(first.clientSaveId)
    expect(retry.baseRevision).toBe(first.baseRevision)
    expect(retry.data).toBe(first.data)
    expect(retry.sha256).toBe(first.sha256)
    unmount()
  })

  it("recovers an offline local checkpoint after remount", async () => {
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: false,
    })
    const firstEditor = createEditor()
    const first = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Offline design",
        editor: firstEditor,
        initialCodec: "open-pencil-native-v1",
        initialRevision: 4,
        onConflict: vi.fn(),
        onLeaseLost: vi.fn(),
        ownerId: "user-1",
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )
    act(() => firstEditor.createShape("STAR", 0, 0, 20, 20))
    await advance(100)
    expect(first.result.current.saveState).toBe("offline")
    expect(first.result.current.hasUnsyncedChanges).toBe(true)
    expect(cloudMocks.save).not.toHaveBeenCalled()
    first.unmount()

    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: true,
    })
    cloudMocks.save.mockResolvedValue(committed(5))
    const second = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Offline design",
        editor: createEditor(),
        initialCodec: "open-pencil-native-v1",
        initialRevision: 4,
        onConflict: vi.fn(),
        onLeaseLost: vi.fn(),
        ownerId: "user-1",
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )
    await advance(0)
    expect(cloudMocks.save).toHaveBeenCalledTimes(1)
    expect(second.result.current.saveState).toBe("saved")
    second.unmount()
  })

  it("lazily commits one native migration for a legacy FIG head", async () => {
    cloudMocks.save.mockResolvedValue(committed(8))
    const hook = renderHook(() =>
      useCloudDocumentPersistence({
        credential,
        documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        documentTitle: "Legacy design",
        editor: createEditor(),
        initialCodec: "open-pencil-fig",
        initialRevision: 7,
        onConflict: vi.fn(),
        onLeaseLost: vi.fn(),
        ownerId: "user-1",
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
      })
    )

    await advance(1_500)
    expect(cloudMocks.save).toHaveBeenCalledOnce()
    expect(cloudMocks.save).toHaveBeenCalledWith(
      expect.objectContaining({
        baseRevision: 7,
        codec: "open-pencil-native-v1",
        source: "migration",
      })
    )
    await advance(5_000)
    expect(cloudMocks.save).toHaveBeenCalledOnce()
    hook.unmount()
  })

  it.each([
    ["LEASE_LOST", "read-only", "lease"],
    ["REVISION_CONFLICT", "conflict", "conflict"],
  ] as const)(
    "preserves the local job when the server reports %s",
    async (code, state, callback) => {
      const onConflict = vi.fn()
      const onLeaseLost = vi.fn()
      cloudMocks.save.mockRejectedValue(
        new CloudDocumentError(code, 409, "Save rejected")
      )
      const editor = createEditor()
      const hook = renderHook(() =>
        useCloudDocumentPersistence({
          credential,
          documentId: "27522e3c-ec20-4238-a30e-91da3ef7c856",
          documentTitle: "Cloud design",
          editor,
          initialCodec: null,
          initialRevision: 0,
          onConflict,
          onLeaseLost,
          ownerId: "user-1",
          roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
        })
      )

      act(() => editor.createShape("RECTANGLE", 0, 0, 20, 20))
      await advance(1_500)
      expect(hook.result.current.saveState).toBe(state)
      expect(storeMocks.jobs.size).toBe(1)
      expect(
        callback === "lease" ? onLeaseLost : onConflict
      ).toHaveBeenCalledOnce()
      hook.unmount()
    }
  )
})
