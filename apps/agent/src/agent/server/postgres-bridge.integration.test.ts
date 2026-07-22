import { createHash, randomUUID } from "node:crypto"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { BridgeErrorCode } from "@workspace/agent-mcp"

import { dbClient } from "@/db/client"

import {
  activateBridgeSession,
  completeBridgeRequest,
  enforceMcpRateLimit,
  getActiveBridgeSummary,
  listPendingBridgeRequests,
  PostgresBridgeCoordinator,
  runBridgeHousekeepingIfDue,
  touchBridgeSession,
} from "./postgres-bridge"

const RUN_INTEGRATION = process.env.RUN_POSTGRES_BRIDGE_INTEGRATION === "1"
const ownerId = `xmcp-test-user-${randomUUID()}`
const email = `${ownerId}@example.test`

async function activate(sessionId: string) {
  return activateBridgeSession({
    clientName: "postgres-integration-test",
    ownerId,
    protocolVersion: "0.1.0",
    sessionId,
  })
}

async function waitForRequests(sessionId: string, count: number) {
  const deadline = Date.now() + 5_000
  while (Date.now() < deadline) {
    const requests = await listPendingBridgeRequests(sessionId)
    if (requests.length === count) return requests
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error(`Timed out waiting for ${count} bridge requests.`)
}

describe.skipIf(!RUN_INTEGRATION)("Postgres bridge coordinator", () => {
  beforeAll(async () => {
    await dbClient`
      insert into "user" (
        id, name, email, "emailVerified", "createdAt", "updatedAt"
      ) values (
        ${ownerId}, 'xMCP integration test', ${email}, true, now(), now()
      )
    `
  })

  afterAll(async () => {
    await dbClient`delete from "user" where id = ${ownerId}`
  })

  it("atomically replaces the active session and binds heartbeats to its owner", async () => {
    const first = `xmcp-test-session-${randomUUID()}`
    const second = `xmcp-test-session-${randomUUID()}`
    await activate(first)
    await activate(second)

    await expect(getActiveBridgeSummary()).resolves.toMatchObject({
      sessionId: second,
      state: "connected",
    })
    await expect(touchBridgeSession(first, ownerId)).resolves.toBe(false)
    await expect(touchBridgeSession(second, ownerId)).resolves.toBe(true)
  })

  it("correlates durable browser responses with waiting MCP calls", async () => {
    const sessionId = `xmcp-test-session-${randomUUID()}`
    const requestId = `xmcp-test-request-${randomUUID()}`
    await activate(sessionId)

    const result = new PostgresBridgeCoordinator().sendToActive({
      id: requestId,
      method: "agent.integration_read",
    })
    await expect(waitForRequests(sessionId, 1)).resolves.toEqual([
      { id: requestId, method: "agent.integration_read" },
    ])
    await expect(
      completeBridgeRequest(
        { id: requestId, ok: true, result: { value: 42 } },
        ownerId
      )
    ).resolves.toBe(true)
    await expect(result).resolves.toEqual({
      id: requestId,
      ok: true,
      result: { value: 42 },
    })
  })

  it("admits four concurrent calls and returns a structured busy error", async () => {
    const sessionId = `xmcp-test-session-${randomUUID()}`
    await activate(sessionId)
    const calls = Array.from({ length: 5 }, (_, index) =>
      new PostgresBridgeCoordinator().sendToActive({
        id: `xmcp-test-request-${randomUUID()}`,
        method: `agent.concurrent_${index}`,
      })
    )

    const requests = await waitForRequests(sessionId, 4)
    await Promise.all(
      requests.map((request) =>
        completeBridgeRequest(
          { id: request.id, ok: true, result: { completed: true } },
          ownerId
        )
      )
    )
    const results = await Promise.all(calls)
    expect(results.filter((result) => result.ok)).toHaveLength(4)
    expect(results.filter((result) => !result.ok)).toEqual([
      expect.objectContaining({
        error: expect.objectContaining({ code: BridgeErrorCode.Busy }),
        ok: false,
      }),
    ])
  })

  it("enforces the atomic per-minute tool-call limit", async () => {
    const clientAddress = `integration-${randomUUID()}`
    const results = await Promise.all(
      Array.from({ length: 31 }, () =>
        enforceMcpRateLimit({ clientAddress, isToolCall: true })
      )
    )
    expect(results.filter((result) => result.allowed)).toHaveLength(30)
    expect(results.filter((result) => !result.allowed)).toHaveLength(1)

    const clientKey = createHash("sha256").update(clientAddress).digest("hex")
    await dbClient`delete from agent_mcp_rate_limit where client_key = ${clientKey}`
  })

  it("runs traffic-driven housekeeping at most once per interval", async () => {
    await dbClient`
      delete from agent_mcp_rate_limit
      where client_key = '__agent_bridge_housekeeping__'
    `
    await expect(runBridgeHousekeepingIfDue()).resolves.toMatchObject({
      rateLimitsDeleted: expect.any(Number),
      requestsDeleted: expect.any(Number),
      sessionsDeleted: expect.any(Number),
    })
    await expect(runBridgeHousekeepingIfDue()).resolves.toBeNull()
  })
})
