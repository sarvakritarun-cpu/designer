const MAX_TRACKED_SESSIONS = 1000

type SessionOwnerRecord = {
  lastSeenAt: number
  ownerId: string
}

const sessionOwners = new Map<string, SessionOwnerRecord>()

function trimSessionOwners() {
  if (sessionOwners.size <= MAX_TRACKED_SESSIONS) return

  const oldest = [...sessionOwners.entries()].sort(
    ([, left], [, right]) => left.lastSeenAt - right.lastSeenAt
  )
  for (const [sessionId] of oldest.slice(
    0,
    sessionOwners.size - MAX_TRACKED_SESSIONS
  )) {
    sessionOwners.delete(sessionId)
  }
}

export function registerDesignerSessionOwner(input: {
  ownerId: string
  sessionId: string
}) {
  sessionOwners.set(input.sessionId, {
    lastSeenAt: Date.now(),
    ownerId: input.ownerId,
  })
  trimSessionOwners()
}

export function getDesignerSessionOwner(sessionId: string) {
  const record = sessionOwners.get(sessionId)
  if (!record) return undefined

  record.lastSeenAt = Date.now()
  return record.ownerId
}
