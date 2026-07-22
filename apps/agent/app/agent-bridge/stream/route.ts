import {
  bridgeHeaders,
  bridgeJson,
  bridgeOptions,
  withBridgeHeaders,
} from "@/agent/server/bridge-route"
import {
  acquireBridgeStreamLease,
  listPendingBridgeRequests,
  subscribeToBridgeEvents,
} from "@/agent/server/postgres-bridge"
import { isAuthResponse, requireAuthenticatedRequest } from "@/lib/auth-server"

export const maxDuration = 300
export const runtime = "nodejs"

const STREAM_ROTATION_MS = 270_000
const KEEPALIVE_MS = 15_000
const DURABLE_POLL_MS = 2_000

function encodeEvent(event: string, payload: unknown, id?: string) {
  const lines = [
    ...(id ? [`id: ${id}`] : []),
    `event: ${event}`,
    `data: ${JSON.stringify(payload)}`,
    "",
    "",
  ]
  return new TextEncoder().encode(lines.join("\n"))
}

export async function GET(request: Request) {
  const auth = await requireAuthenticatedRequest(request)
  if (isAuthResponse(auth)) return withBridgeHeaders(request, auth)

  const sessionId = new URL(request.url).searchParams.get("sessionId")
  if (!sessionId) {
    return bridgeJson(
      request,
      { error: "Missing sessionId query parameter" },
      400
    )
  }
  const leaseId = await acquireBridgeStreamLease(sessionId, auth.user.id)
  if (!leaseId) {
    return bridgeJson(
      request,
      {
        error: {
          code: "PERMISSION_DENIED",
          message: "Bridge session is not active",
        },
        id: "unknown",
        ok: false,
      },
      403
    )
  }

  let stop: (() => void) | undefined
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false
      let delivery = Promise.resolve()
      let unsubscribe = () => {}

      const close = () => {
        if (closed) return
        closed = true
        clearInterval(keepalive)
        clearInterval(durablePoll)
        clearTimeout(rotation)
        unsubscribe()
        try {
          controller.close()
        } catch {
          // The client may already have closed the stream.
        }
      }
      const enqueue = (value: Uint8Array) => {
        if (!closed) controller.enqueue(value)
      }
      const deliverPending = () => {
        delivery = delivery
          .catch(() => undefined)
          .then(async () => {
            const requests = await listPendingBridgeRequests(sessionId)
            for (const bridgeRequest of requests) {
              enqueue(encodeEvent("request", bridgeRequest, bridgeRequest.id))
            }
          })
          .catch((error) => {
            console.error(
              JSON.stringify({
                error: error instanceof Error ? error.message : String(error),
                event: "bridge.stream.delivery_failed",
                sessionId,
              })
            )
          })
        return delivery
      }

      const keepalive = setInterval(
        () => enqueue(new TextEncoder().encode(": keepalive\n\n")),
        KEEPALIVE_MS
      )
      const durablePoll = setInterval(
        () => void deliverPending(),
        DURABLE_POLL_MS
      )
      const rotation = setTimeout(close, STREAM_ROTATION_MS)
      stop = close
      enqueue(new TextEncoder().encode(": connected\n\n"))

      try {
        unsubscribe = await subscribeToBridgeEvents((event) => {
          if (event.sessionId !== sessionId) return
          if (event.type === "session-replaced") {
            enqueue(
              encodeEvent("session-replaced", {
                reason: "SESSION_REPLACED",
                sessionId,
              })
            )
            close()
            return
          }
          if (event.type === "request") void deliverPending()
        })
      } catch (error) {
        console.error(
          JSON.stringify({
            error: error instanceof Error ? error.message : String(error),
            event: "bridge.stream.listen_failed",
            sessionId,
          })
        )
      }
      await deliverPending()
      console.info(
        JSON.stringify({ event: "bridge.stream.opened", leaseId, sessionId })
      )
    },
    cancel() {
      stop?.()
    },
  })

  const headers = bridgeHeaders(request)
  headers.set("content-type", "text/event-stream")
  headers.set("x-accel-buffering", "no")
  return new Response(stream, { headers })
}

export const OPTIONS = bridgeOptions
