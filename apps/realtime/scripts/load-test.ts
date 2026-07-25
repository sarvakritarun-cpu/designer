const roomCount = Number(process.env.LOAD_TEST_ROOMS ?? 100)
const requestsPerRoom = Number(process.env.LOAD_TEST_REQUESTS_PER_ROOM ?? 4)
const host = process.env.LOAD_TEST_PARTYKIT_HOST ?? "127.0.0.1:1999"
const designerOrigin =
  process.env.LOAD_TEST_DESIGNER_ORIGIN ?? "http://127.0.0.1:3001"
const secret = process.env.PARTYKIT_BRIDGE_SECRET?.trim() ?? ""
const secure = !host.startsWith("127.0.0.1") && !host.startsWith("localhost")
const httpProtocol = secure ? "https" : "http"
const wsProtocol = secure ? "wss" : "ws"

if (!Number.isInteger(roomCount) || roomCount < 1) {
  throw new Error("LOAD_TEST_ROOMS must be a positive integer.")
}
if (
  !Number.isInteger(requestsPerRoom) ||
  requestsPerRoom < 1 ||
  requestsPerRoom > 4
) {
  throw new Error("LOAD_TEST_REQUESTS_PER_ROOM must be between 1 and 4.")
}
if (secret.length < 32) {
  throw new Error("PARTYKIT_BRIDGE_SECRET must contain at least 32 characters.")
}

type RoomClient = {
  pendingIds: Set<string>
  roomId: string
  socket: WebSocket
}

const durations: number[] = []
const seenRequestIds = new Set<string>()
let crossRoomDeliveries = 0
let duplicateDeliveries = 0
let failedRequests = 0
let timeoutResponses = 0

function percentile(values: number[], percentileValue: number) {
  if (!values.length) return 0
  const sorted = [...values].sort((left, right) => left - right)
  const index = Math.ceil((percentileValue / 100) * sorted.length) - 1
  return sorted[Math.max(0, index)]!
}

function connectRoom(index: number): Promise<RoomClient> {
  const roomId = crypto.randomUUID()
  const sessionId = crypto.randomUUID()
  const pendingIds = new Set<string>()
  const WebSocketWithHeaders = WebSocket as unknown as new (
    url: string,
    options: { headers: Record<string, string> }
  ) => WebSocket
  const socket = new WebSocketWithHeaders(
    `${wsProtocol}://${host}/parties/main/${roomId}?sessionId=${sessionId}&clientName=load-test&protocolVersion=0.2.0`,
    { headers: { Origin: designerOrigin } }
  )

  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Room ${index} failed to connect.`)),
      10_000
    )
    socket.addEventListener("error", reject, { once: true })
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as {
        request?: { id: string }
        type?: string
      }
      if (message.type === "bridge.ready") {
        clearTimeout(timer)
        resolve({ pendingIds, roomId, socket })
        return
      }
      if (message.type !== "bridge.request" || !message.request) return

      const requestId = message.request.id
      if (!requestId.startsWith(`${roomId}:`)) crossRoomDeliveries += 1
      if (seenRequestIds.has(requestId)) duplicateDeliveries += 1
      seenRequestIds.add(requestId)
      pendingIds.delete(requestId)
      socket.send(
        JSON.stringify({
          response: {
            id: requestId,
            ok: true,
            result: { acknowledged: true },
          },
          type: "bridge.response",
        })
      )
    })
  })
}

async function dispatch(client: RoomClient, index: number) {
  const requestId = `${client.roomId}:${index}:${crypto.randomUUID()}`
  client.pendingIds.add(requestId)
  const startedAt = performance.now()
  try {
    const response = await fetch(
      `${httpProtocol}://${host}/parties/main/${client.roomId}`,
      {
        body: JSON.stringify({
          id: requestId,
          method: "agent.load_test_noop",
        }),
        headers: {
          authorization: `Bearer ${secret}`,
          "content-type": "application/json",
        },
        method: "POST",
      }
    )
    durations.push(performance.now() - startedAt)
    const body = (await response.json()) as {
      error?: { code?: string }
      id?: string
      ok?: boolean
    }
    if (!response.ok || body.ok !== true || body.id !== requestId) {
      failedRequests += 1
      if (response.status === 504 || body.error?.code === "TIMEOUT") {
        timeoutResponses += 1
      }
    }
  } catch {
    durations.push(performance.now() - startedAt)
    failedRequests += 1
  } finally {
    client.pendingIds.delete(requestId)
  }
}

const clients = await Promise.all(
  Array.from({ length: roomCount }, (_, index) => connectRoom(index))
)
await Promise.all(
  clients.flatMap((client) =>
    Array.from({ length: requestsPerRoom }, (_, index) =>
      dispatch(client, index)
    )
  )
)

const totalRequests = roomCount * requestsPerRoom
const pendingCount = clients.reduce(
  (total, client) => total + client.pendingIds.size,
  0
)
const errorRate = failedRequests / totalRequests
const timeoutRate = timeoutResponses / totalRequests
const bridgeP95Ms = percentile(durations, 95)
const result = {
  bridgeP95Ms: Math.round(bridgeP95Ms),
  crossRoomDeliveries,
  duplicateDeliveries,
  errorRate,
  failedRequests,
  pendingCount,
  rooms: roomCount,
  timeoutRate,
  totalRequests,
}

for (const client of clients) client.socket.close()
console.info(JSON.stringify(result))

if (
  crossRoomDeliveries !== 0 ||
  duplicateDeliveries !== 0 ||
  pendingCount !== 0 ||
  bridgeP95Ms >= 1_000 ||
  timeoutRate >= 0.005 ||
  errorRate >= 0.01
) {
  process.exitCode = 1
}

export {}
