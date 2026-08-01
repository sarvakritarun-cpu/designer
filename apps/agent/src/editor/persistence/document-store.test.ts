import { beforeEach, describe, expect, it } from "vitest"
import { IDBFactory } from "fake-indexeddb"

import {
  DOCUMENT_DB_NAME,
  DOCUMENT_STORE_NAME,
  IndexedDbDocumentStore,
  isStoredDocument,
  type StoredDocumentV1,
  type StoredDocumentV2,
} from "./document-store"

function document(
  title: string,
  savedAt: number
): Omit<StoredDocumentV1, "slot"> {
  return {
    schemaVersion: 1,
    codec: "open-pencil-fig",
    savedAt,
    title,
    activePageId: "page:1",
    activePageIndex: 0,
    viewport: { panX: 12, panY: 24, zoom: 1.5 },
    data: Uint8Array.from([savedAt]),
  }
}

function nativeDocument(
  title: string,
  savedAt: number
): Omit<StoredDocumentV2, "slot"> {
  return {
    activePageId: "page:1",
    activePageIndex: 0,
    codec: "open-pencil-native-v1",
    data: Uint8Array.from([79, 80, 68, 83]),
    savedAt,
    schemaVersion: 2,
    title,
    viewport: { panX: 12, panY: 24, zoom: 1.5 },
  }
}

describe("IndexedDbDocumentStore", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: new IDBFactory(),
    })
  })

  it("stores the current document and rotates the previous generation", async () => {
    const store = new IndexedDbDocumentStore()
    await store.save(document("First", 1))
    await store.save(document("Second", 2))

    const generations = await store.loadGenerations()
    expect(generations.current).toMatchObject({
      slot: "current",
      title: "Second",
      savedAt: 2,
    })
    expect(generations.previous).toMatchObject({
      slot: "previous",
      title: "First",
      savedAt: 1,
    })
  })

  it("keeps the valid previous generation during recovery replacement", async () => {
    const store = new IndexedDbDocumentStore()
    await store.save(document("Previous", 1))
    await store.save(document("Broken current", 2))
    await store.save(document("Recovered", 3), { preservePrevious: true })

    const generations = await store.loadGenerations()
    expect(generations.current).toMatchObject({ title: "Recovered" })
    expect(generations.previous).toMatchObject({ title: "Previous" })
  })

  it("clears both autosave generations", async () => {
    const store = new IndexedDbDocumentStore()
    await store.save(document("First", 1))
    await store.save(document("Second", 2))
    await store.clear()

    await expect(store.loadGenerations()).resolves.toEqual({
      current: null,
      previous: null,
    })
  })

  it("persists one bridge room per local document and resets it on clear", async () => {
    const store = new IndexedDbDocumentStore()
    const first = await store.getOrCreateBridgeRoomId()

    await expect(
      new IndexedDbDocumentStore().getOrCreateBridgeRoomId()
    ).resolves.toBe(first)

    await store.clear()
    const replacement = await store.getOrCreateBridgeRoomId()
    expect(replacement).not.toBe(first)
  })

  it("keeps separate cloud mirrors for dual-write rollout", async () => {
    const store = new IndexedDbDocumentStore()
    await store.saveCloudMirror(
      "e01eec89-7569-4828-8f57-6e41174debbb",
      "1a984e61-0ff9-4bab-ae3a-ec037bbce904",
      document("First cloud design", 1)
    )
    await store.saveCloudMirror(
      "a8d68540-8819-4148-ad65-c1be28267ebf",
      "9a039879-6953-4fe0-9ccf-ceb0c41c3864",
      document("Second cloud design", 2)
    )

    await expect(
      store.loadCloudMirror("e01eec89-7569-4828-8f57-6e41174debbb")
    ).resolves.toMatchObject({ title: "First cloud design" })
    await expect(
      store.loadCloudMirror("a8d68540-8819-4148-ad65-c1be28267ebf")
    ).resolves.toMatchObject({ title: "Second cloud design" })
  })

  it("retains stable pending cloud jobs across store instances", async () => {
    const store = new IndexedDbDocumentStore()
    const job = {
      baseRevision: 7,
      clientSaveId: "d02f61d0-9854-49fc-9a30-8c6c07ed27c3",
      codec: "open-pencil-native-v1" as const,
      data: Uint8Array.of(79, 80, 68, 83),
      documentId: "e01eec89-7569-4828-8f57-6e41174debbb",
      key: "user-1\u0000e01eec89-7569-4828-8f57-6e41174debbb\u0000d02f61d0-9854-49fc-9a30-8c6c07ed27c3",
      ownerId: "user-1",
      savedAt: 1,
      sha256: "0".repeat(64),
      source: "autosave" as const,
      started: true,
    }
    await store.saveCloudSaveJob(job)

    await expect(
      new IndexedDbDocumentStore().listCloudSaveJobs(
        job.ownerId,
        job.documentId
      )
    ).resolves.toEqual([job])

    await store.clear()
    await expect(
      store.listCloudSaveJobs(job.ownerId, job.documentId)
    ).resolves.toEqual([job])
  })

  it("persists downloaded font data across store instances", async () => {
    const store = new IndexedDbDocumentStore()
    const bytes = Uint8Array.from([1, 2, 3, 4]).buffer

    await store.write("Example Sans", "Bold", bytes)

    const restored = await new IndexedDbDocumentStore().read(
      "Example Sans",
      "Bold"
    )
    expect(restored).not.toBe(bytes)
    expect([...new Uint8Array(restored ?? new ArrayBuffer(0))]).toEqual([
      1, 2, 3, 4,
    ])
  })

  it("keeps the reusable font cache when a document is cleared", async () => {
    const store = new IndexedDbDocumentStore()
    await store.save(document("First", 1))
    await store.write("Example Sans", "Regular", Uint8Array.of(7).buffer)

    await store.clear()

    await expect(store.loadGenerations()).resolves.toEqual({
      current: null,
      previous: null,
    })
    const restored = await store.read("Example Sans", "Regular")
    expect([...new Uint8Array(restored ?? new ArrayBuffer(0))]).toEqual([7])
  })

  it("adds the font cache when upgrading an existing version-one database", async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(DOCUMENT_DB_NAME, 1)
      request.addEventListener("upgradeneeded", () => {
        request.result.createObjectStore(DOCUMENT_STORE_NAME, {
          keyPath: "slot",
        })
      })
      request.addEventListener("success", () => {
        request.result.close()
        resolve()
      })
      request.addEventListener("error", () => reject(request.error))
    })

    const store = new IndexedDbDocumentStore()
    await store.write("Inter", "Bold", Uint8Array.of(9, 8).buffer)

    const restored = await store.read("Inter", "Bold")
    expect([...new Uint8Array(restored ?? new ArrayBuffer(0))]).toEqual([9, 8])
  })
})

describe("isStoredDocument", () => {
  it("accepts a supported binary document", () => {
    expect(isStoredDocument({ ...document("Valid", 1), slot: "current" })).toBe(
      true
    )
  })

  it("accepts native schema-v2 documents with cloud synchronization metadata", () => {
    expect(
      isStoredDocument({
        ...nativeDocument("Native", 2),
        cloudSync: {
          baseRevision: 1,
          clientSaveId: "d02f61d0-9854-49fc-9a30-8c6c07ed27c3",
          documentId: "e01eec89-7569-4828-8f57-6e41174debbb",
          ownerId: "user-1",
          roomId: "1a984e61-0ff9-4bab-ae3a-ec037bbce904",
          sha256: "0".repeat(64),
          source: "autosave",
          state: "pending",
        },
        slot: "current",
      })
    ).toBe(true)
  })

  it.each([
    { schemaVersion: 3 },
    { codec: "json" },
    { viewport: { panX: 0, panY: 0, zoom: Number.NaN } },
    { viewport: { panX: 0, panY: 0, zoom: 300 } },
    { data: [1, 2, 3] },
  ])("rejects an invalid record override: %o", (override) => {
    expect(
      isStoredDocument({
        ...document("Invalid", 1),
        slot: "current",
        ...override,
      })
    ).toBe(false)
  })
})
