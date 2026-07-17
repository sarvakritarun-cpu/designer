const LOCK_NAME = "designer:current-document"
const LEASE_KEY = "designer.current-document-lease"
const LEASE_DURATION_MS = 6_000
const HEARTBEAT_MS = 2_000

interface LeaseRecord {
  ownerId: string
  expiresAt: number
}

export interface DocumentLock {
  release(): void
  onLost(listener: () => void): () => void
}

function createLockHandle(releaseLock: () => void): {
  lock: DocumentLock
  notifyLost: () => void
} {
  const listeners = new Set<() => void>()
  let released = false

  return {
    lock: {
      release() {
        if (released) return
        released = true
        releaseLock()
        listeners.clear()
      },
      onLost(listener) {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    },
    notifyLost() {
      if (released) return
      for (const listener of listeners) listener()
    },
  }
}

async function acquireWebLock(): Promise<DocumentLock | null> {
  let resolveAcquisition!: (lock: DocumentLock | null) => void
  const acquisition = new Promise<DocumentLock | null>((resolve) => {
    resolveAcquisition = resolve
  })
  let releaseHeldLock!: () => void
  const held = new Promise<void>((resolve) => {
    releaseHeldLock = resolve
  })
  const handle = createLockHandle(releaseHeldLock)

  void navigator.locks
    .request(
      LOCK_NAME,
      { ifAvailable: true, mode: "exclusive" },
      async (lock) => {
        if (!lock) {
          resolveAcquisition(null)
          return
        }
        resolveAcquisition(handle.lock)
        await held
      }
    )
    .catch(() => resolveAcquisition(null))

  return acquisition
}

function parseLease(value: string | null): LeaseRecord | null {
  if (!value) return null
  try {
    const parsed = JSON.parse(value) as Partial<LeaseRecord>
    if (
      typeof parsed.ownerId === "string" &&
      typeof parsed.expiresAt === "number"
    ) {
      return { ownerId: parsed.ownerId, expiresAt: parsed.expiresAt }
    }
  } catch {
    // A malformed lease is treated as expired.
  }
  return null
}

async function acquireLeaseLock(): Promise<DocumentLock | null> {
  const ownerId = crypto.randomUUID()
  const existing = parseLease(localStorage.getItem(LEASE_KEY))
  if (
    existing &&
    existing.ownerId !== ownerId &&
    existing.expiresAt > Date.now()
  ) {
    return null
  }

  const writeLease = () => {
    localStorage.setItem(
      LEASE_KEY,
      JSON.stringify({ ownerId, expiresAt: Date.now() + LEASE_DURATION_MS })
    )
  }

  writeLease()
  await new Promise((resolve) => window.setTimeout(resolve, 50))
  if (parseLease(localStorage.getItem(LEASE_KEY))?.ownerId !== ownerId) {
    return null
  }

  let interval = 0
  let released = false
  const handle = createLockHandle(() => {
    released = true
    window.clearInterval(interval)
    window.removeEventListener("storage", handleStorage)
    window.removeEventListener("pagehide", handlePageHide)
    if (parseLease(localStorage.getItem(LEASE_KEY))?.ownerId === ownerId) {
      localStorage.removeItem(LEASE_KEY)
    }
  })

  const loseOwnership = () => {
    if (released) return
    handle.notifyLost()
    handle.lock.release()
  }
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === LEASE_KEY &&
      parseLease(event.newValue)?.ownerId !== ownerId
    ) {
      loseOwnership()
    }
  }
  const handlePageHide = () => handle.lock.release()

  interval = window.setInterval(() => {
    const lease = parseLease(localStorage.getItem(LEASE_KEY))
    if (lease?.ownerId !== ownerId) {
      loseOwnership()
      return
    }
    writeLease()
  }, HEARTBEAT_MS)
  window.addEventListener("storage", handleStorage)
  window.addEventListener("pagehide", handlePageHide, { once: true })

  return handle.lock
}

export function acquireDocumentLock(): Promise<DocumentLock | null> {
  if ("locks" in navigator) return acquireWebLock()
  return acquireLeaseLock()
}
