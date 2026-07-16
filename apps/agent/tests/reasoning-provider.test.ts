import { createOpenAICompatible } from "@ai-sdk/openai-compatible"
import { streamText } from "ai"
import { describe, expect, it, vi } from "vitest"

function sseResponse(chunks: readonly Record<string, unknown>[]) {
  const body = [
    ...chunks.map((chunk) => `data: ${JSON.stringify(chunk)}`),
    "data: [DONE]",
    "",
  ].join("\n\n")

  return new Response(body, {
    headers: { "content-type": "text/event-stream" },
  })
}

function completionChunk(
  delta: Record<string, unknown>,
  finishReason: string | null = null
) {
  return {
    choices: [{ delta, finish_reason: finishReason, index: 0 }],
    created: 1,
    id: "chatcmpl-test",
    model: "Kimi-K2.6",
    object: "chat.completion.chunk",
  }
}

describe("Azure Foundry OpenAI-compatible provider", () => {
  it("streams Kimi reasoning_content as AI SDK reasoning events", async () => {
    const provider = createOpenAICompatible({
      apiKey: "test-key",
      baseURL: "https://example.test/openai/v1",
      fetch: vi.fn(async () =>
        sseResponse([
          completionChunk({
            reasoning_content: "Inspect the canvas. ",
            role: "assistant",
          }),
          completionChunk({ reasoning_content: "Then update it." }),
          completionChunk({ content: "Done." }),
          completionChunk({}, "stop"),
        ])
      ),
      name: "azure-foundry-test",
    })
    const result = streamText({
      model: provider.chatModel("Kimi-K2.6"),
      prompt: "Create a design",
    })
    const reasoningDeltas: string[] = []

    for await (const part of result.fullStream) {
      if (part.type === "reasoning-delta") {
        reasoningDeltas.push(part.text)
      }
    }

    expect(reasoningDeltas.join("")).toBe("Inspect the canvas. Then update it.")
  })

  it("replays reasoning_content with an assistant tool call", async () => {
    let requestBody: Record<string, unknown> | undefined
    const provider = createOpenAICompatible({
      apiKey: "test-key",
      baseURL: "https://example.test/openai/v1",
      fetch: vi.fn(async (_url, init) => {
        requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>
        return sseResponse([
          completionChunk({ content: "The canvas is connected." }),
          completionChunk({}, "stop"),
        ])
      }),
      name: "azure-foundry-test",
    })
    const result = streamText({
      messages: [
        { content: "Inspect the canvas", role: "user" },
        {
          content: [
            {
              text: "I should verify the bridge first.",
              type: "reasoning",
            },
            {
              input: {},
              toolCallId: "call-1",
              toolName: "server_info",
              type: "tool-call",
            },
          ],
          role: "assistant",
        },
        {
          content: [
            {
              output: { type: "json", value: { connected: true } },
              toolCallId: "call-1",
              toolName: "server_info",
              type: "tool-result",
            },
          ],
          role: "tool",
        },
      ],
      model: provider.chatModel("Kimi-K2.6"),
    })

    await result.consumeStream()

    const messages = requestBody?.messages as Array<Record<string, unknown>>
    expect(messages[1]).toMatchObject({
      reasoning_content: "I should verify the bridge first.",
      role: "assistant",
    })
    expect(messages[1]?.tool_calls).toEqual([
      {
        function: { arguments: "{}", name: "server_info" },
        id: "call-1",
        type: "function",
      },
    ])
  })
})
