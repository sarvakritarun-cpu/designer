import { afterEach, describe, expect, it, vi } from "vitest"

import { flushBeforeLogout } from "./logout-guard"

describe("flushBeforeLogout", () => {
  afterEach(() => vi.useRealTimers())

  it("requires a verified cloud flush", async () => {
    const flush = vi.fn().mockResolvedValue(true)
    await expect(flushBeforeLogout({ flush })).resolves.toBe(true)
    expect(flush).toHaveBeenCalledWith({ requireCloud: true })
  })

  it("blocks logout after the final-save timeout", async () => {
    vi.useFakeTimers()
    const result = flushBeforeLogout(
      { flush: vi.fn(() => new Promise<boolean>(() => undefined)) },
      15_000
    )
    await vi.advanceTimersByTimeAsync(15_000)
    await expect(result).resolves.toBe(false)
  })

  it("blocks logout when the cloud flush fails", async () => {
    await expect(
      flushBeforeLogout({ flush: vi.fn().mockResolvedValue(false) })
    ).resolves.toBe(false)
  })
})
