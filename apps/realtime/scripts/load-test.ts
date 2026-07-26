import { SignJWT } from "jose"

const userCount = Number(process.env.LOAD_TEST_USERS ?? 100)
const documentsPerUser = Number(process.env.LOAD_TEST_DOCUMENTS_PER_USER ?? 5)
const requestsPerEditor = Number(process.env.LOAD_TEST_REQUESTS_PER_EDITOR ?? 4)
const host = process.env.LOAD_TEST_PARTYKIT_HOST ?? "127.0.0.1:1999"
const designerOrigin =
  process.env.LOAD_TEST_DESIGNER_ORIGIN ?? "http://127.0.0.1:3001"
const secret = process.env.PARTYKIT_BRIDGE_SECRET?.trim() ?? ""
const ticketKey = process.env.PARTYKIT_TICKET_SIGNING_KEY_CURRENT?.trim() ?? ""
const secure = !host.startsWith("127.0.0.1") && !host.startsWith("localhost")
const httpProtocol = secure ? "https" : "http"
const wsProtocol = secure ? "wss" : "ws"

if (!Number.isInteger(userCount) || userCount < 1) {
  throw new Error("LOAD_TEST_USERS must be a positive integer.")
}
if (
  !Number.isInteger(documentsPerUser) ||
  documentsPerUser < 1 ||
  documentsPerUser > 20
) {
  throw new Error("LOAD_TEST_DOCUMENTS_PER_USER must be between 1 and 20.")
}
if (
  !Number.isInteger(requestsPerEditor) ||
  requestsPerEditor < 1 ||
  requestsPerEditor > 4
) {
  throw new Error("LOAD_TEST_REQUESTS_PER_EDITOR must be between 1 and 4.")
}
if (secret.length < 32 || ticketKey.length < 32) {
  throw new Error(
    "PARTYKIT_BRIDGE_SECRET and PARTYKIT_TICKET_SIGNING_KEY_CURRENT must each contain at least 32 characters."
  )
}

type EditorClient = {
  browserSessionId: string
  clientId: string
  documentId: string
  pendingIds: Set<string>
  roomId: string
  socket: WebSocket
  userIndex: number
}

const dispatchDurations: number[] = []
const resolutionDurations: number[] = []
const seenRequestIds = new Set<string>()
let crossTargetDeliveries = 0
let duplicateDeliveries = 0
let failedRequests = 0
let timeoutResponses = 0

function percentile(values: number[], percentileValue: number) {
  if (!values.length) return 0
  const sorted = [...values].sort((left, right) => left - right)
  const index = Math.ceil((percentileValue / 100) * sorted.length) - 1
  return sorted[Math.max(0, index)]!
}

async function createTicket(input: EditorClient) {
  const now = Math.floor(Date.now() / 1_000)
  return new SignJWT({
    bridgeRoomId: input.roomId,
    browserSessionId: input.browserSessionId,
    clientId: input.clientId,
    documentId: input.documentId,
    title: `Load design ${input.documentId.slice(0, 8)}`,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setAudience("designer-partykit")
    .setExpirationTime(now + 60)
    .setIssuedAt(now)
    .setIssuer("designer-agent")
    .setJti(crypto.randomUUID())
    .setSubject(`load-user-${input.userIndex}`)
    .sign(new TextEncoder().encode(ticketKey))
}

async function connectEditor(
  userIndex: number,
  roomId: string
): Promise<EditorClient> {
  const browserSessionId = crypto.randomUUID()
  const client: EditorClient = {
    browserSessionId,
    clientId: crypto.randomUUID(),
    documentId: crypto.randomUUID(),
    pendingIds: new Set(),
    roomId,
    socket: null as unknown as WebSocket,
    userIndex,
  }
  const WebSocketWithHeaders = WebSocket as unknown as new (
    url: string,
    options: { headers: Record<string, string> }
  ) => WebSocket
  const socket = new WebSocketWithHeaders(
    `${wsProtocol}://${host}/parties/main/${roomId}?browserSessionId=${browserSessionId}&clientName=load-test&protocolVersion=0.3.0`,
    { headers: { Origin: designerOrigin } }
  )
  client.socket = socket

  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () =>
        reject(
          new Error(
            `User ${userIndex} document ${client.documentId} failed to connect.`
          )
        ),
      10_000
    )
    socket.addEventListener("error", reject, { once: true })
    socket.addEventListener(
      "open",
      () => {
        void createTicket(client).then((ticket) => {
          socket.send(JSON.stringify({ ticket, type: "bridge.authenticate" }))
        })
      },
      { once: true }
    )
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as {
        request?: { id: string }
        target?: {
          browserSessionId: string
          documentId: string
        }
        type?: string
      }
      if (message.type === "bridge.ready") {
        socket.send(
          JSON.stringify({
            focused: false,
            lastInteractionAt: 0,
            type: "bridge.presence",
            visible: true,
          })
        )
        clearTimeout(timer)
        resolve(client)
        return
      }
      if (
        message.type !== "bridge.request" ||
        !message.request ||
        !message.target
      ) {
        return
      }

      const requestId = message.request.id
      if (
        message.target.documentId !== client.documentId ||
        message.target.browserSessionId !== client.browserSessionId ||
        !requestId.startsWith(`${client.documentId}:`)
      ) {
        crossTargetDeliveries += 1
      }
      if (seenRequestIds.has(requestId)) duplicateDeliveries += 1
      seenRequestIds.add(requestId)
      client.pendingIds.delete(requestId)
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

async function roomPost(roomId: string, body: unknown) {
  return fetch(`${httpProtocol}://${host}/parties/main/${roomId}`, {
    body: JSON.stringify(body),
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/json",
    },
    method: "POST",
  })
}

async function verifyResolution(client: EditorClient) {
  const routingKey =
    `load-routing-${client.userIndex}-${client.documentId}`.padEnd(32, "0")
  await roomPost(client.roomId, {
    documentId: client.documentId,
    routingKey,
    type: "router.select",
  })
  const startedAt = performance.now()
  const response = await roomPost(client.roomId, {
    routingKey,
    type: "router.resolve",
  })
  resolutionDurations.push(performance.now() - startedAt)
  const body = (await response.json()) as {
    ok?: boolean
    resolution?: { target?: { documentId?: string } }
  }
  if (
    !response.ok ||
    body.ok !== true ||
    body.resolution?.target?.documentId !== client.documentId
  ) {
    failedRequests += 1
  }
}

async function dispatch(client: EditorClient, index: number) {
  const requestId = `${client.documentId}:${index}:${crypto.randomUUID()}`
  client.pendingIds.add(requestId)
  const startedAt = performance.now()
  try {
    const response = await roomPost(client.roomId, {
      request: { id: requestId, method: "agent.load_test_noop" },
      target: {
        browserSessionId: client.browserSessionId,
        clientId: client.clientId,
        documentId: client.documentId,
      },
      type: "router.dispatch",
    })
    dispatchDurations.push(performance.now() - startedAt)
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
    dispatchDurations.push(performance.now() - startedAt)
    failedRequests += 1
  } finally {
    client.pendingIds.delete(requestId)
  }
}

const users = await Promise.all(
  Array.from({ length: userCount }, async (_, userIndex) => {
    const roomId = crypto.randomUUID()
    return Promise.all(
      Array.from({ length: documentsPerUser }, () =>
        connectEditor(userIndex, roomId)
      )
    )
  })
)
const clients = users.flat()
await Promise.all(clients.map(verifyResolution))

// The room limit is sixteen, so each user's editor bursts are scheduled in
// groups of four documents while preserving four concurrent requests/editor.
for (let offset = 0; offset < documentsPerUser; offset += 4) {
  await Promise.all(
    users.flatMap((editors) =>
      editors
        .slice(offset, offset + 4)
        .flatMap((client) =>
          Array.from({ length: requestsPerEditor }, (_, index) =>
            dispatch(client, index)
          )
        )
    )
  )
}

const totalRequests = clients.length * requestsPerEditor
const pendingCount = clients.reduce(
  (total, client) => total + client.pendingIds.size,
  0
)
const errorRate = failedRequests / (totalRequests + clients.length)
const timeoutRate = timeoutResponses / totalRequests
const bridgeP95Ms = percentile(dispatchDurations, 95)
const resolutionP95Ms = percentile(resolutionDurations, 95)
const result = {
  bridgeP95Ms: Math.round(bridgeP95Ms),
  crossTargetDeliveries,
  documents: clients.length,
  duplicateDeliveries,
  errorRate,
  failedRequests,
  pendingCount,
  resolutionP95Ms: Math.round(resolutionP95Ms),
  timeoutRate,
  totalRequests,
  users: userCount,
}

for (const client of clients) client.socket.close()
console.info(JSON.stringify(result))

if (
  crossTargetDeliveries !== 0 ||
  duplicateDeliveries !== 0 ||
  pendingCount !== 0 ||
  bridgeP95Ms >= 1_000 ||
  resolutionP95Ms >= 250 ||
  timeoutRate >= 0.005 ||
  errorRate >= 0.01
) {
  process.exitCode = 1
}

export {}
