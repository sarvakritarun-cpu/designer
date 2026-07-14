export const DOCUMENT_DB_NAME = "designer-editor"
export const DOCUMENT_DB_VERSION = 1
export const DOCUMENT_STORE_NAME = "documents"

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

export interface SaveDocumentOptions {
  preservePrevious?: boolean
}

export interface DocumentStore {
  loadGenerations(): Promise<DocumentGenerations>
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

export class IndexedDbDocumentStore implements DocumentStore {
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
    const transaction = database.transaction(DOCUMENT_STORE_NAME, "readwrite")
    transaction.objectStore(DOCUMENT_STORE_NAME).clear()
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
