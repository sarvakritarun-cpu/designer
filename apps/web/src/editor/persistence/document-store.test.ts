import { beforeEach, describe, expect, it } from "vitest"
import { IDBFactory } from "fake-indexeddb"

import {
  IndexedDbDocumentStore,
  isStoredDocument,
  type StoredDocumentV1,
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
})

describe("isStoredDocument", () => {
  it("accepts a supported binary document", () => {
    expect(isStoredDocument({ ...document("Valid", 1), slot: "current" })).toBe(
      true
    )
  })

  it.each([
    { schemaVersion: 2 },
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
