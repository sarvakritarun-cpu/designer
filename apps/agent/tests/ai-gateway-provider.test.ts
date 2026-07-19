import { createGateway, streamText } from "ai"
import { describe, expect, it, vi } from "vitest"

import {
  DESIGNER_MODEL_ID,
  DESIGNER_MODEL_PROVIDER_OPTIONS,
} from "../agent/lib/config"

function gatewayStream(events: readonly Record<string, unknown>[]) {
  const body = `${events
    .map((event) => `data: ${JSON.stringify(event)}`)
    .join("\n\n")}\n\n`

  return new Response(body, {
    headers: { "content-type": "text/event-stream" },
  })
}

const usage = {
  inputTokens: {
    cacheRead: 0,
    cacheWrite: 0,
    noCache: 10,
    total: 10,
  },
  outputTokens: {
    reasoning: 0,
    text: 4,
    total: 4,
  },
}

describe("Vercel AI Gateway provider", () => {
  it("streams the configured model through the Gateway language-model endpoint", async () => {
    let requestUrl = ""
    let requestHeaders = new Headers()
    let requestBody: Record<string, unknown> | undefined
    const gateway = createGateway({
      apiKey: "test-gateway-key",
      baseURL: "https://gateway.test/v3/ai",
      fetch: vi.fn(async (input, init) => {
        requestUrl = String(input)
        requestHeaders = new Headers(init?.headers)
        requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>
        return gatewayStream([
          { type: "text-start", id: "text-1" },
          { type: "text-delta", id: "text-1", delta: "Done." },
          { type: "text-end", id: "text-1" },
          {
            type: "finish",
            finishReason: { unified: "stop", raw: "stop" },
            usage,
          },
        ])
      }),
    })
    const result = streamText({
      model: gateway(DESIGNER_MODEL_ID),
      prompt: "Create a design",
      providerOptions: DESIGNER_MODEL_PROVIDER_OPTIONS,
    })

    await expect(result.text).resolves.toBe("Done.")
    expect(requestUrl).toBe("https://gateway.test/v3/ai/language-model")
    expect(requestHeaders.get("authorization")).toBe("Bearer test-gateway-key")
    expect(requestHeaders.get("ai-language-model-id")).toBe(
      "moonshotai/kimi-k3"
    )
    expect(requestHeaders.get("ai-language-model-streaming")).toBe("true")
    expect(requestBody?.providerOptions).toEqual(
      DESIGNER_MODEL_PROVIDER_OPTIONS
    )
  })

  it("passes Gateway tool calls through the AI SDK stream", async () => {
    const gateway = createGateway({
      apiKey: "test-gateway-key",
      baseURL: "https://gateway.test/v3/ai",
      fetch: vi.fn(async () =>
        gatewayStream([
          {
            type: "tool-call",
            toolCallId: "call-1",
            toolName: "server_info",
            input: "{}",
          },
          {
            type: "finish",
            finishReason: { unified: "tool-calls", raw: "tool_calls" },
            usage,
          },
        ])
      ),
    })
    const result = streamText({
      model: gateway(DESIGNER_MODEL_ID),
      prompt: "Inspect the canvas",
    })
    const toolCalls: Array<{ input: unknown; toolName: string }> = []

    for await (const part of result.fullStream) {
      if (part.type === "tool-call") {
        toolCalls.push({ input: part.input, toolName: part.toolName })
      }
    }

    expect(toolCalls).toEqual([{ input: {}, toolName: "server_info" }])
  })
})
