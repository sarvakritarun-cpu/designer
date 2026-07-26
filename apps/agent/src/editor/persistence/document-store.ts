import type { DownloadedFontCache } from "@open-pencil/core/text"

export const DOCUMENT_DB_NAME = "designer-editor"
export const DOCUMENT_DB_VERSION = 4
export const DOCUMENT_STORE_NAME = "documents"
export const FONT_ASSET_STORE_NAME = "font-assets"
export const BRIDGE_CONFIG_STORE_NAME = "bridge-config"
export const CLOUD_MIRROR_STORE_NAME = "cloud-mirrors"

const FONT_CACHE_MAX_BYTES = 64 * 1024 * 1024
const FONT_CACHE_MAX_ENTRIES = 128

export type DocumentSlot = "current" | "previous"

export interface StoredViewport {
  panX: number
  panY: number
  zoom: number
}

export interface StoredDocumentV1 {
  slot: DocumentSlot
  schemaVersion: 1
  codec: "open-pencil-fig"
  savedAt: number
  title: string
  activePageId: string
  activePageIndex: number
  viewport: StoredViewport
  data: Uint8Array
}

export interface DocumentGenerations {
  current: unknown | null
  previous: unknown | null
}

interface StoredFontAssetV1 {
  key: string
  family: string
  style: string
  data: ArrayBuffer
  byteLength: number
  cachedAt: number
  lastUsedAt: number
}

export interface SaveDocumentOptions {
  preservePrevious?: boolean
}

export interface DocumentStore {
  loadGenerations(): Promise<DocumentGenerations>
  loadCloudMirror(documentId: string): Promise<unknown | null>
  getOrCreateBridgeRoomId(): Promise<string>
  setBridgeRoomId(roomId: string): Promise<void>
  saveCloudMirror(
    documentId: string,
    roomId: string,
    document: Omit<StoredDocumentV1, "slot">
  ): Promise<void>
  save(
    document: Omit<StoredDocumentV1, "slot">,
    options?: SaveDocumentOptions
  ): Promise<void>
  clear(): Promise<void>
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result), {
      once: true,
    })
    request.addEventListener(
      "error",
      () => reject(request.error ?? new Error("IndexedDB request failed")),
      { once: true }
    )
  })
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener("complete", () => resolve(), { once: true })
    transaction.addEventListener(
      "abort",
      () =>
        reject(transaction.error ?? new Error("IndexedDB transaction aborted")),
      { once: true }
    )
    transaction.addEventListener(
      "error",
      () =>
        reject(transaction.error ?? new Error("IndexedDB transaction failed")),
      { once: true }
    )
  })
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DOCUMENT_DB_NAME, DOCUMENT_DB_VERSION)

    request.addEventListener("upgradeneeded", () => {
      const database = request.result
      if (!database.objectStoreNames.contains(DOCUMENT_STORE_NAME)) {
        database.createObjectStore(DOCUMENT_STORE_NAME, { keyPath: "slot" })
      }
      if (!database.objectStoreNames.contains(FONT_ASSET_STORE_NAME)) {
        const fontStore = database.createObjectStore(FONT_ASSET_STORE_NAME, {
          keyPath: "key",
        })
        fontStore.createIndex("lastUsedAt", "lastUsedAt")
      }
      if (!database.objectStoreNames.contains(BRIDGE_CONFIG_STORE_NAME)) {
        database.createObjectStore(BRIDGE_CONFIG_STORE_NAME, {
          keyPath: "key",
        })
      }
      if (!database.objectStoreNames.contains(CLOUD_MIRROR_STORE_NAME)) {
        database.createObjectStore(CLOUD_MIRROR_STORE_NAME, {
          keyPath: "documentId",
        })
      }
    })
    request.addEventListener(
      "success",
      () => {
        const database = request.result
        database.addEventListener("versionchange", () => database.close())
        resolve(database)
      },
      { once: true }
    )
    request.addEventListener(
      "error",
      () => reject(request.error ?? new Error("Unable to open IndexedDB")),
      { once: true }
    )
    request.addEventListener(
      "blocked",
      () => reject(new Error("IndexedDB upgrade is blocked by another tab")),
      { once: true }
    )
  })
}

function fontAssetKey(family: string, style: string) {
  return `${family}\u0000${style}`
}

function isStoredFontAsset(value: unknown): value is StoredFontAssetV1 {
  if (!value || typeof value !== "object") return false
  const asset = value as Partial<StoredFontAssetV1>
  return (
    typeof asset.key === "string" &&
    typeof asset.family === "string" &&
    typeof asset.style === "string" &&
    asset.data instanceof ArrayBuffer &&
    asset.data.byteLength > 0 &&
    asset.byteLength === asset.data.byteLength &&
    typeof asset.cachedAt === "number" &&
    typeof asset.lastUsedAt === "number"
  )
}

export class IndexedDbDocumentStore
  implements DocumentStore, DownloadedFontCache
{
  private databasePromise: Promise<IDBDatabase> | null = null

  private getDatabase() {
    this.databasePromise ??= openDatabase()
    return this.databasePromise
  }

  async loadGenerations(): Promise<DocumentGenerations> {
    const database = await this.getDatabase()
    const transaction = database.transaction(DOCUMENT_STORE_NAME, "readonly")
    const store = transaction.objectStore(DOCUMENT_STORE_NAME)
    const [current, previous] = await Promise.all([
      requestResult(store.get("current")),
      requestResult(store.get("previous")),
    ])
    await transactionComplete(transaction)

    return {
      current: current ?? null,
      previous: previous ?? null,
    }
  }

  async loadCloudMirror(documentId: string): Promise<unknown | null> {
    const database = await this.getDatabase()
    const transaction = database.transaction(
      CLOUD_MIRROR_STORE_NAME,
      "readonly"
    )
    const value = await requestResult(
      transaction.objectStore(CLOUD_MIRROR_STORE_NAME).get(documentId)
    )
    await transactionComplete(transaction)
    return value ?? null
  }

  async getOrCreateBridgeRoomId(): Promise<string> {
    const database = await this.getDatabase()
    const transaction = database.transaction(
      BRIDGE_CONFIG_STORE_NAME,
      "readwrite"
    )
    const store = transaction.objectStore(BRIDGE_CONFIG_STORE_NAME)
    const existing = await requestResult<{ key: string; roomId: string }>(
      store.get("current")
    )
    const roomId =
      typeof existing?.roomId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        existing.roomId
      )
        ? existing.roomId
        : crypto.randomUUID()
    if (existing?.roomId !== roomId) {
      store.put({ key: "current", roomId })
    }
    await transactionComplete(transaction)
    return roomId
  }

  async setBridgeRoomId(roomId: string): Promise<void> {
    const database = await this.getDatabase()
    const transaction = database.transaction(
      BRIDGE_CONFIG_STORE_NAME,
      "readwrite"
    )
    transaction
      .objectStore(BRIDGE_CONFIG_STORE_NAME)
      .put({ key: "current", roomId })
    await transactionComplete(transaction)
  }

  async saveCloudMirror(
    documentId: string,
    roomId: string,
    document: Omit<StoredDocumentV1, "slot">
  ): Promise<void> {
    const database = await this.getDatabase()
    const transaction = database.transaction(
      CLOUD_MIRROR_STORE_NAME,
      "readwrite"
    )
    transaction
      .objectStore(CLOUD_MIRROR_STORE_NAME)
      .put({ ...document, documentId, roomId })
    await transactionComplete(transaction)
  }

  async save(
    document: Omit<StoredDocumentV1, "slot">,
    options: SaveDocumentOptions = {}
  ): Promise<void> {
    const database = await this.getDatabase()
    const transaction = database.transaction(DOCUMENT_STORE_NAME, "readwrite")
    const store = transaction.objectStore(DOCUMENT_STORE_NAME)
    const current = await requestResult<StoredDocumentV1 | undefined>(
      store.get("current")
    )

    if (current && !options.preservePrevious) {
      store.put({ ...current, slot: "previous" satisfies DocumentSlot })
    }
    store.put({ ...document, slot: "current" satisfies DocumentSlot })
    await transactionComplete(transaction)
  }

  async clear(): Promise<void> {
    const database = await this.getDatabase()
    const transaction = database.transaction(
      [DOCUMENT_STORE_NAME, BRIDGE_CONFIG_STORE_NAME],
      "readwrite"
    )
    transaction.objectStore(DOCUMENT_STORE_NAME).clear()
    transaction.objectStore(BRIDGE_CONFIG_STORE_NAME).clear()
    await transactionComplete(transaction)
  }

  async deleteDatabase(): Promise<void> {
    if (this.databasePromise) {
      const database = await this.databasePromise
      database.close()
      this.databasePromise = null
    }
    await deleteLegacyDocumentDatabase()
  }

  async read(family: string, style: string): Promise<ArrayBuffer | null> {
    const database = await this.getDatabase()
    const transaction = database.transaction(FONT_ASSET_STORE_NAME, "readwrite")
    const store = transaction.objectStore(FONT_ASSET_STORE_NAME)
    const asset = await requestResult(store.get(fontAssetKey(family, style)))

    if (!isStoredFontAsset(asset)) {
      await transactionComplete(transaction)
      return null
    }

    store.put({ ...asset, lastUsedAt: Date.now() })
    await transactionComplete(transaction)
    return asset.data.slice(0)
  }

  async write(family: string, style: string, data: ArrayBuffer): Promise<void> {
    if (data.byteLength === 0 || data.byteLength > FONT_CACHE_MAX_BYTES) return

    const database = await this.getDatabase()
    const transaction = database.transaction(FONT_ASSET_STORE_NAME, "readwrite")
    const store = transaction.objectStore(FONT_ASSET_STORE_NAME)
    const now = Date.now()
    const copy = data.slice(0)
    store.put({
      key: fontAssetKey(family, style),
      family,
      style,
      data: copy,
      byteLength: copy.byteLength,
      cachedAt: now,
      lastUsedAt: now,
    } satisfies StoredFontAssetV1)

    const assets = (await requestResult(store.getAll())).filter(
      isStoredFontAsset
    )
    assets.sort((a, b) => b.lastUsedAt - a.lastUsedAt)
    let totalBytes = 0
    for (const [index, asset] of assets.entries()) {
      totalBytes += asset.byteLength
      if (
        index >= FONT_CACHE_MAX_ENTRIES ||
        totalBytes > FONT_CACHE_MAX_BYTES
      ) {
        store.delete(asset.key)
      }
    }

    await transactionComplete(transaction)
  }
}

function isFiniteViewport(value: unknown): value is StoredViewport {
  if (!value || typeof value !== "object") return false
  const viewport = value as Partial<StoredViewport>
  return (
    Number.isFinite(viewport.panX) &&
    Number.isFinite(viewport.panY) &&
    Number.isFinite(viewport.zoom) &&
    Number(viewport.zoom) >= 0.02 &&
    Number(viewport.zoom) <= 256
  )
}

export function isStoredDocument(value: unknown): value is StoredDocumentV1 {
  if (!value || typeof value !== "object") return false
  const document = value as Partial<StoredDocumentV1>

  return (
    (document.slot === "current" || document.slot === "previous") &&
    document.schemaVersion === 1 &&
    document.codec === "open-pencil-fig" &&
    typeof document.savedAt === "number" &&
    Number.isFinite(document.savedAt) &&
    typeof document.title === "string" &&
    typeof document.activePageId === "string" &&
    Number.isInteger(document.activePageIndex) &&
    Number(document.activePageIndex) >= 0 &&
    isFiniteViewport(document.viewport) &&
    document.data instanceof Uint8Array
  )
}

export function documentArrayBuffer(document: StoredDocumentV1): ArrayBuffer {
  const { buffer, byteLength, byteOffset } = document.data
  return buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer
}

export function deleteLegacyDocumentDatabase(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DOCUMENT_DB_NAME)
    request.addEventListener("success", () => resolve(), { once: true })
    request.addEventListener(
      "error",
      () =>
        reject(request.error ?? new Error("Unable to delete local database")),
      { once: true }
    )
    request.addEventListener(
      "blocked",
      () => reject(new Error("Close other Designer tabs and try again.")),
      { once: true }
    )
  })
}
