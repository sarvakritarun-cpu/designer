import { afterEach, describe, expect, it, vi } from "vitest"
import { isDisabledToolSentinel } from "eve/tools"

import { searchPexelsPhotos } from "../agent/lib/pexels"

afterEach(() => {
  vi.resetModules()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("Designer media tools", () => {
  it("maps bounded Tavily search results without returning raw page content", async () => {
    vi.stubEnv("DESIGNER_MEDIA_TOOLS_ENABLED", "true")
    vi.stubEnv("TAVILY_API_KEY", "tavily-test-key")
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({
        request_id: "request-1",
        results: [
          {
            content: "A concise source summary.",
            score: 0.9,
            title: "Design reference",
            url: "https://example.com/reference",
          },
        ],
      })
    )
    vi.stubGlobal("fetch", fetchMock)
    const { default: webSearch } = await import("../agent/tools/web_search")
    if (isDisabledToolSentinel(webSearch)) {
      throw new Error("Expected web_search to be enabled for this test.")
    }

    const result = await webSearch.execute(
      { maxResults: 2, query: "current design reference" },
      { abortSignal: new AbortController().signal } as never
    )

    expect(result).toEqual({
      query: "current design reference",
      requestId: "request-1",
      results: [
        {
          snippet: "A concise source summary.",
          title: "Design reference",
          url: "https://example.com/reference",
        },
      ],
    })
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.tavily.com/search",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer tavily-test-key",
        }),
        method: "POST",
      })
    )
    const requestBody = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body)
    ) as Record<string, unknown>
    expect(requestBody).toMatchObject({
      include_answer: false,
      include_images: false,
      include_raw_content: false,
      max_results: 2,
      search_depth: "basic",
      topic: "general",
    })
    expect(requestBody).not.toHaveProperty("safe_search")
  })

  it("maps Pexels results to attributed HTTPS image choices", async () => {
    vi.stubEnv("PEXELS_API_KEY", "pexels-test-key")
    const fetchMock = vi.fn<typeof fetch>(async () =>
      Response.json({
        photos: [
          {
            alt: "A bright workspace",
            avg_color: "#d4c2ab",
            height: 1200,
            id: 42,
            photographer: "A. Photographer",
            photographer_url: "https://www.pexels.com/@photographer",
            src: {
              large2x: "https://images.pexels.com/photos/42/large.jpeg",
              medium: "https://images.pexels.com/photos/42/medium.jpeg",
            },
            url: "https://www.pexels.com/photo/bright-workspace-42/",
            width: 1800,
          },
        ],
      })
    )
    vi.stubGlobal("fetch", fetchMock)

    const result = await searchPexelsPhotos({
      limit: 1,
      orientation: "landscape",
      query: "bright workspace",
      signal: new AbortController().signal,
    })

    expect(result).toEqual([
      expect.objectContaining({
        pageUrl: "https://www.pexels.com/photo/bright-workspace-42/",
        photoId: 42,
        photographer: "A. Photographer",
        thumbnailUrl: "https://images.pexels.com/photos/42/medium.jpeg",
      }),
    ])
    const [requestUrl, requestInit] = fetchMock.mock.calls[0] ?? []
    expect(String(requestUrl)).toContain("query=bright+workspace")
    expect(String(requestUrl)).toContain("orientation=landscape")
    expect(requestInit).toMatchObject({
      headers: { Authorization: "pexels-test-key" },
      redirect: "error",
    })
  })
})
