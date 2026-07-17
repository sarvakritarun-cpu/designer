import { afterEach, describe, expect, it, vi } from "vitest"

import { generateRecraftVector } from "./recraft"

const SVG =
  '<svg viewBox="0 0 100 100"><path d="M0 0L100 0L50 100Z" fill="#ff0000"/></svg>'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("generateRecraftVector", () => {
  it("requests one private base64 vector with bounded model controls", async () => {
    vi.stubEnv("RECRAFT_API_KEY", "test-recraft-key")
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        data: [{ b64_json: Buffer.from(SVG).toString("base64") }],
      })
    )

    const result = await generateRecraftVector({
      artworkType: "illustration",
      aspectRatio: "4:3",
      palette: ["#112233", "#aabbcc"],
      prompt: "A confident geometric bird in flight",
      seed: 42,
      signal: new AbortController().signal,
    })

    expect(result).toMatchObject({ height: 100, pathCount: 1, width: 100 })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe(
      "https://external.api.recraft.ai/v1/images/generations/vector"
    )
    expect(init).toMatchObject({
      headers: {
        authorization: "Bearer test-recraft-key",
        "content-type": "application/json",
      },
      method: "POST",
    })
    expect(JSON.parse(String(init?.body))).toMatchObject({
      controls: {
        colors: [{ rgb: [17, 34, 51] }, { rgb: [170, 187, 204] }],
      },
      model: "recraftv4_1_pro_vector",
      n: 1,
      random_seed: 42,
      response_format: "b64_json",
      size: "4:3",
    })
  })

  it("does not retry a failed paid request", async () => {
    vi.stubEnv("RECRAFT_API_KEY", "test-recraft-key")
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 503 }))

    await expect(
      generateRecraftVector({
        artworkType: "logo",
        aspectRatio: "1:1",
        prompt: "A minimal geometric bird monogram",
        seed: 42,
        signal: new AbortController().signal,
      })
    ).rejects.toThrow(/status 503/)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })
})
