import { createOpenAI } from "@ai-sdk/openai"
import { streamText } from "ai"
import { describe, expect, it, vi } from "vitest"

function sseResponse(events: readonly Record<string, unknown>[]) {
  const body = [
    ...events.map((event) => `data: ${JSON.stringify(event)}`),
    "data: [DONE]",
    "",
  ].join("\n\n")

  return new Response(body, {
    headers: { "content-type": "text/event-stream" },
  })
}

function responseCreated() {
  return {
    response: {
      created_at: 1,
      id: "resp-test",
      model: "gpt-5.5",
      service_tier: null,
    },
    type: "response.created",
  }
}

function responseCompleted() {
  return {
    response: {
      incomplete_details: null,
      reasoning: null,
      service_tier: null,
      usage: {
        input_tokens: 10,
        input_tokens_details: { cached_tokens: 0 },
        output_tokens: 4,
        output_tokens_details: { reasoning_tokens: 0 },
      },
    },
    type: "response.completed",
  }
}

describe("Azure Foundry Responses provider", () => {
  it("streams gpt-5.5 through the v1 Responses endpoint without api-version", async () => {
    let requestUrl = ""
    let requestBody: Record<string, unknown> | undefined
    const provider = createOpenAI({
      apiKey: "test-key",
      baseURL: "https://foundry.test/openai/v1",
      fetch: vi.fn(async (input, init) => {
        requestUrl = String(input)
        requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>
        return sseResponse([
          responseCreated(),
          {
            item: { id: "msg-1", phase: "final_answer", type: "message" },
            output_index: 0,
            type: "response.output_item.added",
          },
          {
            delta: "Done.",
            item_id: "msg-1",
            type: "response.output_text.delta",
          },
          {
            item: { id: "msg-1", phase: "final_answer", type: "message" },
            output_index: 0,
            type: "response.output_item.done",
          },
          responseCompleted(),
        ])
      }),
      name: "azure-foundry-test",
    })
    const result = streamText({
      model: provider.responses("gpt-5.5"),
      prompt: "Create a design",
    })

    await expect(result.text).resolves.toBe("Done.")
    expect(requestUrl).toBe("https://foundry.test/openai/v1/responses")
    expect(requestUrl).not.toContain("api-version")
    expect(requestBody).toMatchObject({ model: "gpt-5.5", stream: true })
  })

  it("converts streamed Responses function calls into AI SDK tool calls", async () => {
    const provider = createOpenAI({
      apiKey: "test-key",
      baseURL: "https://foundry.test/openai/v1",
      fetch: vi.fn(async () =>
        sseResponse([
          responseCreated(),
          {
            item: {
              arguments: "",
              call_id: "call-1",
              id: "fc-1",
              name: "server_info",
              namespace: null,
              type: "function_call",
            },
            output_index: 0,
            type: "response.output_item.added",
          },
          {
            delta: "{}",
            item_id: "fc-1",
            output_index: 0,
            type: "response.function_call_arguments.delta",
          },
          {
            item: {
              arguments: "{}",
              call_id: "call-1",
              id: "fc-1",
              name: "server_info",
              namespace: null,
              status: "completed",
              type: "function_call",
            },
            output_index: 0,
            type: "response.output_item.done",
          },
          responseCompleted(),
        ])
      ),
      name: "azure-foundry-test",
    })
    const result = streamText({
      model: provider.responses("gpt-5.5"),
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
