// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import type {
  ReasoningMessagePartProps,
  ToolCallMessagePartProps,
} from "@assistant-ui/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ReasoningPart, ToolProgress } from "./DesignerThread"
import { formatToolInputSummary } from "./tool-input-summary"

afterEach(cleanup)

function reasoningProps(
  text: string,
  status: ReasoningMessagePartProps["status"]
): ReasoningMessagePartProps {
  return {
    status,
    text,
    type: "reasoning",
  }
}

function toolProps(
  overrides: Partial<ToolCallMessagePartProps> = {}
): ToolCallMessagePartProps {
  return {
    addResult: vi.fn(),
    args: { id: "node-1" },
    argsText: '{"id":"node-1"}',
    respondToApproval: vi.fn(),
    resume: vi.fn(),
    status: { type: "running" },
    toolCallId: "call-1",
    toolName: "designer__delete_node",
    type: "tool-call",
    ...overrides,
  }
}

describe("ReasoningPart", () => {
  it("keeps streamed reasoning behind progressive disclosure", async () => {
    const { container } = render(
      <ReasoningPart
        {...reasoningProps("Inspecting the canvas", { type: "running" })}
      />
    )
    const details = container.querySelector("details")

    await waitFor(() => expect(details?.open).toBe(false))
    expect(screen.getByText("Thinking through the design…")).toBeTruthy()
    fireEvent.click(screen.getByText("Thinking through the design…"))
    expect(details?.open).toBe(true)
    expect(screen.getByText("Inspecting the canvas")).toBeTruthy()
  })

  it("shows a planning fallback before reasoning text arrives", () => {
    render(<ReasoningPart {...reasoningProps("", { type: "running" })} />)
    expect(screen.getByText("Planning the design…")).toBeTruthy()
  })
})

describe("ToolProgress approvals", () => {
  it("submits an approval only once and immediately marks it approved", () => {
    const respondToApproval = vi.fn()
    render(
      <ToolProgress
        {...toolProps({
          approval: { id: "approval-1" },
          respondToApproval,
        })}
      />
    )
    const allow = screen.getByRole("button", { name: "Allow" })

    fireEvent.click(allow)
    fireEvent.click(allow)

    expect(respondToApproval).toHaveBeenCalledTimes(1)
    expect(respondToApproval).toHaveBeenCalledWith({ approved: true })
    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Deny" })).toBeNull()
    expect(screen.getByText("Approved")).toBeTruthy()
  })

  it("labels session continuation separately from canvas approval", () => {
    render(
      <ToolProgress
        {...toolProps({
          approval: { id: "approval-runtime" },
          toolName: "Session limit continuation",
        })}
      />
    )

    expect(screen.getByText("Continue this AI session")).toBeTruthy()
    expect(
      screen.getByText(/reached its configured session budget/i)
    ).toBeTruthy()
  })

  it("keeps the resolved approval visible", () => {
    render(
      <ToolProgress
        {...toolProps({
          approval: { approved: false, id: "approval-1" },
          isError: true,
          status: { reason: "error", type: "incomplete" },
        })}
      />
    )

    expect(screen.getByText("Canvas action denied")).toBeTruthy()
    expect(screen.getByText("Denied")).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull()
  })

  it("uses a semantic tool marker and expandable details", () => {
    const { container } = render(
      <ToolProgress
        {...toolProps({
          approval: undefined,
          args: { query: "summer" },
          status: { type: "running" },
          toolName: "designer__search_icons",
        })}
      />
    )

    expect(screen.getByText("Searching for icons")).toBeTruthy()
    expect(container.querySelector(".text-agent-search")).toBeTruthy()
    fireEvent.click(screen.getByText("Searching for icons"))
    expect(screen.getByText("search_icons")).toBeTruthy()
  })
})

describe("formatToolInputSummary", () => {
  it("redacts secrets and omits large opaque payloads", () => {
    const summary = formatToolInputSummary({
      apiKey: "do-not-render",
      content: "A".repeat(600),
      title: "Summer sale",
    })

    expect(summary).toContain('"apiKey": "[redacted]"')
    expect(summary).not.toContain("do-not-render")
    expect(summary).toContain("[large payload omitted: 600 characters]")
    expect(summary).toContain("Summer sale")
  })
})
