import { createHash, randomUUID } from "node:crypto"

import {
  BridgeErrorCode,
  EmptyBridgeSessionSummary,
  type BridgeSessionCoordinator,
  type BridgeSessionSummary,
} from "@workspace/agent-mcp"
import type {
  BridgeRequest,
  BridgeResponse,
} from "@workspace/agent-mcp/protocol"

import { dbClient, directDbClient } from "@/db/client"

const BRIDGE_EVENT_CHANNEL = "designer_bridge_events"
const ACTIVE_SLOT = 1
export const BRIDGE_HEARTBEAT_INTERVAL_MS = 5_000
const HEARTBEAT_TIMEOUT_MS = BRIDGE_HEARTBEAT_INTERVAL_MS * 2
export const BRIDGE_REQUEST_TIMEOUT_MS = 15_000
const MAX_PENDING_REQUESTS = 4
const STREAM_LEASE_MS = 280_000
const FALLBACK_POLL_MS = 500
const HOUSEKEEPING_CLIENT_KEY = "__agent_bridge_housekeeping__"
const HOUSEKEEPING_INTERVAL_MS = 15 * 60 * 1_000

export type BridgeEvent = {
  requestId?: string
  sessionId: string
  type: "request" | "response" | "session-replaced"
}

type RequestRow = {
  method: string
  params: unknown
  request_id: string
  response: unknown
  session_id: string
  state: string
}

type SessionRow = {
  connected_at_ms: number | string
  last_seen_at_ms: number | string
  session_id: string
}

export function parseEpochMilliseconds(value: number | string) {
  const milliseconds = Number(value)
  if (!Number.isFinite(milliseconds)) {
    throw new Error("Bridge session returned an invalid timestamp.")
  }
  return milliseconds
}

function parseEvent(value: string): BridgeEvent | null {
  try {
    const parsed = JSON.parse(value) as Partial<BridgeEvent>
    if (
      typeof parsed.sessionId !== "string" ||
      !["request", "response", "session-replaced"].includes(String(parsed.type))
    ) {
      return null
    }
    return parsed as BridgeEvent
  } catch {
    return null
  }
}

class BridgeNotificationHub {
  private listeners = new Set<(event: BridgeEvent) => void>()
  private listening: Promise<void> | null = null

  async ensureListening() {
    if (!this.listening) {
      this.listening = directDbClient
        .listen(BRIDGE_EVENT_CHANNEL, (value) => {
          const event = parseEvent(value)
          if (!event) return
          for (const listener of this.listeners) listener(event)
        })
        .then(() => undefined)
        .catch((error) => {
          this.listening = null
          throw error
        })
    }
    await this.listening
  }

  async subscribe(listener: (event: BridgeEvent) => void) {
    await this.ensureListening()
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}

const notifications = new BridgeNotificationHub()

async function notify(event: BridgeEvent) {
  await dbClient.notify(BRIDGE_EVENT_CHANNEL, JSON.stringify(event))
}

function disconnectedResponse(id: string, message: string): BridgeResponse {
  return {
    error: { code: BridgeErrorCode.BridgeDisconnected, message },
    id,
    ok: false,
  }
}

function timeoutResponse(id: string): BridgeResponse {
  return {
    error: {
      code: BridgeErrorCode.Timeout,
      message: "Bridge request timed out",
    },
    id,
    ok: false,
  }
}

function toBridgeRequest(row: RequestRow): BridgeRequest {
  return {
    id: row.request_id,
    method: row.method,
    ...(row.params === null ? {} : { params: row.params }),
  }
}

export async function getActiveBridgeSummary(): Promise<BridgeSessionSummary> {
  const expired = await dbClient<SessionRow[]>`
    update agent_bridge_session
    set active_slot = null, status = 'expired', updated_at = now()
    where active_slot = ${ACTIVE_SLOT} and heartbeat_deadline <= now()
    returning session_id,
      (extract(epoch from connected_at) * 1000)::bigint as connected_at_ms,
      (extract(epoch from last_seen_at) * 1000)::bigint as last_seen_at_ms
  `
  await Promise.all(
    expired.map((row) =>
      notify({ sessionId: row.session_id, type: "session-replaced" }).catch(
        (error) => {
          console.error(
            JSON.stringify({
              error: error instanceof Error ? error.message : String(error),
              event: "bridge.session.notify_failed",
              sessionId: row.session_id,
            })
          )
        }
      )
    )
  )

  const [active] = await dbClient<SessionRow[]>`
    select session_id,
      (extract(epoch from connected_at) * 1000)::bigint as connected_at_ms,
      (extract(epoch from last_seen_at) * 1000)::bigint as last_seen_at_ms
    from agent_bridge_session
    where active_slot = ${ACTIVE_SLOT}
      and status = 'active'
      and heartbeat_deadline > now()
    limit 1
  `
  if (!active) return EmptyBridgeSessionSummary
  return {
    connectedAt: parseEpochMilliseconds(active.connected_at_ms),
    lastSeenAt: parseEpochMilliseconds(active.last_seen_at_ms),
    sessionId: active.session_id,
    state: "connected",
  }
}

export async function activateBridgeSession(input: {
  clientName: string
  ownerId: string
  protocolVersion: string
  sessionId: string
}) {
  const previous = await dbClient.begin(async (sql) => {
    await sql`select pg_advisory_xact_lock(hashtext('agent_bridge_active_session'))`
    const [current] = await sql<{ session_id: string }[]>`
      select session_id from agent_bridge_session
      where active_slot = ${ACTIVE_SLOT} for update
    `
    await sql`
      update agent_bridge_session
      set active_slot = null, status = 'replaced', replaced_at = now(),
          updated_at = now()
      where active_slot = ${ACTIVE_SLOT} and session_id <> ${input.sessionId}
    `
    await sql`
      insert into agent_bridge_session (
        session_id, owner_id, client_name, protocol_version, status,
        active_slot, generation, connected_at, last_seen_at,
        heartbeat_deadline, created_at, updated_at
      ) values (
        ${input.sessionId}, ${input.ownerId}, ${input.clientName},
        ${input.protocolVersion}, 'active', ${ACTIVE_SLOT}, 1, now(), now(),
        now() + (${HEARTBEAT_TIMEOUT_MS} * interval '1 millisecond'), now(), now()
      )
      on conflict (session_id) do update set
        owner_id = excluded.owner_id,
        client_name = excluded.client_name,
        protocol_version = excluded.protocol_version,
        status = 'active',
        active_slot = ${ACTIVE_SLOT},
        generation = agent_bridge_session.generation + 1,
        connected_at = case when agent_bridge_session.status = 'active'
          then agent_bridge_session.connected_at else now() end,
        last_seen_at = now(),
        heartbeat_deadline = now() + (${HEARTBEAT_TIMEOUT_MS} * interval '1 millisecond'),
        replaced_at = null,
        updated_at = now()
    `
    return current?.session_id
  })

  if (previous && previous !== input.sessionId) {
    await notify({ sessionId: previous, type: "session-replaced" }).catch(
      (error) => {
        console.error(
          JSON.stringify({
            error: error instanceof Error ? error.message : String(error),
            event: "bridge.session.notify_failed",
            sessionId: previous,
          })
        )
      }
    )
  }
  await runBridgeHousekeepingIfDue()
  return {
    heartbeatIntervalMs: BRIDGE_HEARTBEAT_INTERVAL_MS,
    sessionId: input.sessionId,
  }
}

export async function touchBridgeSession(sessionId: string, ownerId: string) {
  const rows = await dbClient`
    update agent_bridge_session
    set last_seen_at = now(),
        heartbeat_deadline = now() + (${HEARTBEAT_TIMEOUT_MS} * interval '1 millisecond'),
        updated_at = now()
    where session_id = ${sessionId}
      and owner_id = ${ownerId}
      and active_slot = ${ACTIVE_SLOT}
      and status = 'active'
    returning session_id
  `
  return rows.length > 0
}

export async function acquireBridgeStreamLease(
  sessionId: string,
  ownerId: string
) {
  const leaseId = randomUUID()
  const rows = await dbClient`
    update agent_bridge_session
    set stream_lease_id = ${leaseId},
        stream_lease_expires_at = now() + (${STREAM_LEASE_MS} * interval '1 millisecond'),
        updated_at = now()
    where session_id = ${sessionId}
      and owner_id = ${ownerId}
      and active_slot = ${ACTIVE_SLOT}
      and status = 'active'
      and heartbeat_deadline > now()
    returning session_id
  `
  return rows.length ? leaseId : null
}

export async function listPendingBridgeRequests(sessionId: string) {
  const rows = await dbClient<RequestRow[]>`
    update agent_bridge_request
    set state = 'delivered', delivered_at = coalesce(delivered_at, now()),
        delivery_attempts = delivery_attempts + 1
    where request_id in (
      select request_id from agent_bridge_request
      where session_id = ${sessionId}
        and state in ('pending', 'delivered')
        and expires_at > now()
      order by created_at limit ${MAX_PENDING_REQUESTS}
    )
    returning request_id, session_id, method, params, state, response
  `
  return rows.map(toBridgeRequest)
}

export async function completeBridgeRequest(
  response: BridgeResponse,
  ownerId: string
) {
  const rows = await dbClient<{ session_id: string }[]>`
    update agent_bridge_request
    set state = 'completed', response = ${dbClient.json(response as never)},
        completed_at = now()
    where request_id = ${response.id}
      and session_id in (
        select session_id from agent_bridge_session where owner_id = ${ownerId}
      )
      and state in ('pending', 'delivered')
      and expires_at > now()
    returning session_id
  `
  const sessionId = rows[0]?.session_id
  if (sessionId) {
    await notify({ requestId: response.id, sessionId, type: "response" })
  }
  return Boolean(sessionId)
}

async function readRequestResponse(requestId: string) {
  const [row] = await dbClient<RequestRow[]>`
    select request_id, session_id, method, params, state, response
    from agent_bridge_request where request_id = ${requestId} limit 1
  `
  return row?.state === "completed" ? (row.response as BridgeResponse) : null
}

async function waitForResponse(request: BridgeRequest, sessionId: string) {
  let done = false
  let unsubscribe = () => {}
  let timeout: ReturnType<typeof setTimeout>
  let fallback: ReturnType<typeof setInterval>
  let finish!: (response: BridgeResponse) => void

  const pending = new Promise<BridgeResponse>((resolve) => {
    finish = (response: BridgeResponse) => {
      if (done) return
      done = true
      unsubscribe()
      clearTimeout(timeout)
      clearInterval(fallback)
      resolve(response)
    }
    timeout = setTimeout(
      () => finish(timeoutResponse(request.id)),
      BRIDGE_REQUEST_TIMEOUT_MS
    )
    fallback = setInterval(() => {
      void readRequestResponse(request.id)
        .then((response) => {
          if (response) finish(response)
        })
        .catch(() => undefined)
    }, FALLBACK_POLL_MS)
  })

  try {
    unsubscribe = await notifications.subscribe((event) => {
      if (event.type !== "response" || event.requestId !== request.id) return
      void readRequestResponse(request.id)
        .then((response) => {
          if (response) finish(response)
        })
        .catch(() => undefined)
    })
  } catch {
    // The durable-row fallback remains active if LISTEN is unavailable.
  }

  if (done) unsubscribe()
  try {
    const existing = await readRequestResponse(request.id)
    if (existing) finish(existing)
  } catch {
    // Polling and the timeout continue when the immediate read is unavailable.
  }

  return pending.finally(async () => {
    await dbClient`
      update agent_bridge_request set state = 'expired'
      where request_id = ${request.id} and session_id = ${sessionId}
        and state in ('pending', 'delivered') and expires_at <= now()
    `
  })
}

export class PostgresBridgeCoordinator implements BridgeSessionCoordinator {
  private summary: BridgeSessionSummary = EmptyBridgeSessionSummary

  getSummary() {
    return this.summary
  }

  async refresh() {
    this.summary = await getActiveBridgeSummary()
    return this.summary
  }

  sendToActive(request: BridgeRequest) {
    return this.dispatch(request)
  }

  private async dispatch(request: BridgeRequest): Promise<BridgeResponse> {
    const startedAt = Date.now()
    const summary = await this.refresh()
    if (!summary.sessionId) {
      return disconnectedResponse(
        request.id,
        "No active editor bridge session is connected."
      )
    }

    await notifications.ensureListening().catch(() => undefined)
    const admitted = await dbClient.begin(async (sql) => {
      await sql`select pg_advisory_xact_lock(hashtext(${summary.sessionId}))`
      const [capacity] = await sql<{ pending_count: number }[]>`
        select count(*)::int as pending_count from agent_bridge_request
        where session_id = ${summary.sessionId}
          and state in ('pending', 'delivered') and expires_at > now()
      `
      if ((capacity?.pending_count ?? 0) >= MAX_PENDING_REQUESTS) return false
      await sql`
        insert into agent_bridge_request (
          request_id, session_id, method, params, state, expires_at
        ) values (
          ${request.id}, ${summary.sessionId}, ${request.method},
          ${
            request.params === undefined
              ? null
              : sql.json(request.params as never)
          },
          'pending', now() + (${BRIDGE_REQUEST_TIMEOUT_MS} * interval '1 millisecond')
        ) on conflict (request_id) do nothing
      `
      return true
    })
    if (!admitted) {
      return {
        error: {
          code: BridgeErrorCode.Busy,
          message: "The editor bridge already has four pending requests.",
        },
        id: request.id,
        ok: false,
      }
    }

    await notify({
      requestId: request.id,
      sessionId: summary.sessionId,
      type: "request",
    }).catch((error) => {
      console.error(
        JSON.stringify({
          error: error instanceof Error ? error.message : String(error),
          event: "bridge.request.notify_failed",
          requestId: request.id,
          sessionId: summary.sessionId,
        })
      )
    })
    const response = await waitForResponse(request, summary.sessionId)
    console.info(
      JSON.stringify({
        deploymentId: process.env.VERCEL_DEPLOYMENT_ID ?? null,
        durationMs: Date.now() - startedAt,
        event: "bridge.request.completed",
        requestId: request.id,
        resultClass: response.ok ? "success" : response.error.code,
        sessionId: summary.sessionId,
        toolName: request.method,
      })
    )
    return response
  }
}

export async function subscribeToBridgeEvents(
  listener: (event: BridgeEvent) => void
) {
  return notifications.subscribe(listener)
}

export async function enforceMcpRateLimit(input: {
  clientAddress: string
  isToolCall: boolean
}) {
  const clientKey = createHash("sha256")
    .update(input.clientAddress)
    .digest("hex")
  const [row] = await dbClient<
    {
      protocol_requests: number
      tool_calls: number
    }[]
  >`
    insert into agent_mcp_rate_limit (
      client_key, bucket_start, protocol_requests, tool_calls, updated_at
    ) values (
      ${clientKey}, date_trunc('minute', now()), 1,
      ${input.isToolCall ? 1 : 0}, now()
    ) on conflict (client_key, bucket_start) do update set
      protocol_requests = agent_mcp_rate_limit.protocol_requests + 1,
      tool_calls = agent_mcp_rate_limit.tool_calls + ${input.isToolCall ? 1 : 0},
      updated_at = now()
    returning protocol_requests, tool_calls
  `
  await runBridgeHousekeepingIfDue()
  return {
    allowed:
      (row?.protocol_requests ?? 0) <= 120 && (row?.tool_calls ?? 0) <= 30,
    protocolRemaining: Math.max(0, 120 - (row?.protocol_requests ?? 0)),
    toolRemaining: Math.max(0, 30 - (row?.tool_calls ?? 0)),
  }
}

export async function cleanupBridgeState() {
  const [requests, sessions, limits] = await dbClient.begin(async (sql) => {
    const requestRows = await sql`
      delete from agent_bridge_request
      where (state = 'completed' and completed_at < now() - interval '15 minutes')
         or expires_at < now() - interval '1 hour'
      returning request_id
    `
    const sessionRows = await sql`
      delete from agent_bridge_session
      where active_slot is null and updated_at < now() - interval '24 hours'
      returning session_id
    `
    const limitRows = await sql`
      delete from agent_mcp_rate_limit
      where bucket_start < now() - interval '2 hours'
        and client_key <> ${HOUSEKEEPING_CLIENT_KEY}
      returning client_key
    `
    return [requestRows, sessionRows, limitRows]
  })
  return {
    rateLimitsDeleted: limits.length,
    requestsDeleted: requests.length,
    sessionsDeleted: sessions.length,
  }
}

export async function runBridgeHousekeepingIfDue() {
  const rows = await dbClient`
    insert into agent_mcp_rate_limit (
      client_key, bucket_start, protocol_requests, tool_calls, updated_at
    ) values (
      ${HOUSEKEEPING_CLIENT_KEY}, timestamp '1970-01-01', 0, 0, now()
    ) on conflict (client_key, bucket_start) do update set
      updated_at = now()
    where agent_mcp_rate_limit.updated_at <=
      now() - (${HOUSEKEEPING_INTERVAL_MS} * interval '1 millisecond')
    returning client_key
  `
  if (!rows.length) return null

  try {
    const result = await cleanupBridgeState()
    console.info(
      JSON.stringify({ event: "bridge.housekeeping.completed", ...result })
    )
    return result
  } catch (error) {
    console.error(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
        event: "bridge.housekeeping.failed",
      })
    )
    return null
  }
}
