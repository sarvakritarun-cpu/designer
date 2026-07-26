// @vitest-environment jsdom

import { useState } from "react"
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  MessagePrimitive,
  Suggestions,
  ThreadPrimitive,
  useAui,
  useLocalRuntime,
} from "@assistant-ui/react"
import {
  DEFAULT_DESIGNER_MODEL_ID,
  type GraphicDesignFormatSelection,
  type GraphicDesignSkillId,
} from "@workspace/agent-contracts"
import type {
  ChatModelAdapter,
  ReasoningMessagePartProps,
  ThreadMessageLike,
  ToolCallMessagePartProps,
} from "@assistant-ui/react"
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import {
  ActivityGroup,
  AssistantTextPart,
  DesignerDirectiveText,
  DesignerSkillSuggestion,
  DesignerThread,
  ReasoningPart,
  ToolProgress,
} from "./DesignerThread"
import { DesignerSkillProvider } from "./DesignerSkillContext"
import { DESIGNER_SKILL_SUGGESTIONS } from "./designer-skills"
import { formatToolInputSummary } from "./tool-input-summary"

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      disconnect() {}
      observe() {}
      unobserve() {}
    }
  )
})

afterEach(cleanup)
afterAll(() => vi.unstubAllGlobals())

const noOpAdapter: ChatModelAdapter = {
  async *run() {},
}

function DesignerThreadTestProvider() {
  const runtime = useLocalRuntime(noOpAdapter)
  const aui = useAui({
    suggestions: Suggestions(DESIGNER_SKILL_SUGGESTIONS),
  })
  const [selectedSkillId, setSelectedSkillId] =
    useState<GraphicDesignSkillId | null>(null)
  const [selectedFormat, setSelectedFormat] =
    useState<GraphicDesignFormatSelection>("auto")

  return (
    <AssistantRuntimeProvider aui={aui} runtime={runtime}>
      <DesignerSkillProvider
        selectedSkillId={selectedSkillId}
        setSelectedSkillId={setSelectedSkillId}
      >
        <DesignerThread
          approvalErrorVersion={0}
          error={null}
          onFormatChange={setSelectedFormat}
          onModelChange={() => undefined}
          selectedFormat={selectedFormat}
          selectedModelId={DEFAULT_DESIGNER_MODEL_ID}
          tokenUsage={undefined}
        />
      </DesignerSkillProvider>
    </AssistantRuntimeProvider>
  )
}

function DesignerSkillSuggestionTestProvider() {
  const runtime = useLocalRuntime(noOpAdapter)
  const aui = useAui({
    suggestions: Suggestions(DESIGNER_SKILL_SUGGESTIONS),
  })
  const [selectedSkillId, setSelectedSkillId] =
    useState<GraphicDesignSkillId | null>(null)

  return (
    <AssistantRuntimeProvider aui={aui} runtime={runtime}>
      <DesignerSkillProvider
        selectedSkillId={selectedSkillId}
        setSelectedSkillId={setSelectedSkillId}
      >
        <ThreadPrimitive.Root>
          <ThreadPrimitive.Suggestions
            components={{ Suggestion: DesignerSkillSuggestion }}
          />
          <ComposerPrimitive.Root>
            <ComposerPrimitive.Input aria-label="Test design prompt" />
          </ComposerPrimitive.Root>
          <output data-testid="selected-skill">{selectedSkillId}</output>
        </ThreadPrimitive.Root>
      </DesignerSkillProvider>
    </AssistantRuntimeProvider>
  )
}

describe("Designer skill discovery", () => {
  it("chooses a visible production format", async () => {
    render(<DesignerThreadTestProvider />)

    fireEvent.click(
      screen.getByRole("combobox", { name: "Choose graphic format" })
    )
    fireEvent.click(
      await screen.findByRole("option", { name: /YouTube thumbnail/ })
    )

    expect(
      screen.getByRole("combobox", { name: "Choose graphic format" })
        .textContent
    ).toContain("YouTube thumbnail")
  })

  it("selects a suggested skill and fills the composer", async () => {
    render(<DesignerSkillSuggestionTestProvider />)

    fireEvent.click(screen.getByText("YouTube thumbnail"))

    await waitFor(() =>
      expect(
        screen.getByDisplayValue("Create a scroll-stopping YouTube thumbnail")
      ).toBeTruthy()
    )
    expect(screen.getByTestId("selected-skill").textContent).toBe(
      "youtube-thumbnail"
    )
  })

  it("selects a skill from the Assistant UI slash-command popover", async () => {
    render(<DesignerThreadTestProvider />)

    fireEvent.click(
      screen.getByRole("button", { name: "Choose a design skill" })
    )
    fireEvent.click(await screen.findByText("Ad creative"))

    expect(
      screen.getByRole("button", { name: "Clear Ad creative skill" })
    ).toBeTruthy()
  })

  it("shows and moves a visible active option with keyboard navigation", async () => {
    render(<DesignerThreadTestProvider />)

    fireEvent.click(
      screen.getByRole("button", { name: "Choose a design skill" })
    )
    const input = screen.getByRole("textbox", { name: "Describe a design" })
    const options = await screen.findAllByRole("option")

    expect(options[0]?.getAttribute("data-highlighted")).toBe("")
    expect(options[0]?.getAttribute("aria-selected")).toBe("true")

    fireEvent.keyDown(input, { key: "ArrowDown" })

    await waitFor(() => {
      expect(options[1]?.getAttribute("data-highlighted")).toBe("")
      expect(options[1]?.getAttribute("aria-selected")).toBe("true")
      expect(input.getAttribute("aria-activedescendant")).toBe(options[1]?.id)
    })

    fireEvent.keyDown(input, { key: "Enter" })

    await waitFor(() =>
      expect(
        screen.getByRole("button", {
          name: "Clear YouTube thumbnail skill",
        })
      ).toBeTruthy()
    )
    expect(screen.queryByRole("listbox", { name: "Design skills" })).toBeNull()
  })

  it("uses the keyboard active treatment for mouse navigation too", async () => {
    render(<DesignerThreadTestProvider />)

    fireEvent.click(
      screen.getByRole("button", { name: "Choose a design skill" })
    )
    const marketingOption = await screen.findByRole("option", {
      name: /Ad creative/,
    })
    fireEvent.mouseMove(marketingOption)

    await waitFor(() => {
      expect(marketingOption.getAttribute("data-highlighted")).toBe("")
      expect(marketingOption.getAttribute("aria-selected")).toBe("true")
    })
  })

  it("renders a persisted skill directive as a user-message chip", () => {
    render(
      <DesignerDirectiveText
        status={{ type: "complete" }}
        text={":command[Logo design]{name=logo-design}\nCreate a school logo"}
        type="text"
      />
    )

    const skillChip = screen.getByLabelText("Design skill: Logo design")
    expect(skillChip.textContent).toBe("Logo design")
    expect(skillChip.className).toContain("border-editor-border")
    expect(skillChip.className).toContain("bg-editor-control")
    expect(skillChip.className).not.toContain("agent-create")
    expect(screen.getByText("Create a school logo")).toBeTruthy()
    expect(screen.queryByText(/:command\[/)).toBeNull()
  })
})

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

describe("ActivityGroup", () => {
  it("does not reopen after the user collapses it during streaming", async () => {
    const { container, rerender } = render(
      <ActivityGroup running stepCount={1} waitingForApproval={false}>
        <div>Planning</div>
      </ActivityGroup>
    )
    const details = container.querySelector("details")

    await waitFor(() => expect(details?.open).toBe(true))
    fireEvent.click(screen.getByText("Designing your canvas…"))
    await waitFor(() => expect(details?.open).toBe(false))

    rerender(
      <ActivityGroup running={false} stepCount={1} waitingForApproval={false}>
        <div>Planning</div>
      </ActivityGroup>
    )
    rerender(
      <ActivityGroup running stepCount={2} waitingForApproval={false}>
        <div>Planning</div>
        <div>Editing</div>
      </ActivityGroup>
    )

    expect(details?.open).toBe(false)
  })

  it("does not close after the user expands a settled activity rail", async () => {
    const { container, rerender } = render(
      <ActivityGroup running={false} stepCount={2} waitingForApproval={false}>
        <div>Planning</div>
        <div>Editing</div>
      </ActivityGroup>
    )
    const details = container.querySelector("details")

    expect(details?.open).toBe(false)
    fireEvent.click(screen.getByText("Design work completed · 2 steps"))
    await waitFor(() => expect(details?.open).toBe(true))

    rerender(
      <ActivityGroup running stepCount={3} waitingForApproval={false}>
        <div>Planning</div>
        <div>Editing</div>
        <div>Reviewing</div>
      </ActivityGroup>
    )

    expect(details?.open).toBe(true)
  })
})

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

describe("AssistantTextPart", () => {
  it("renders assistant markdown as semantic HTML", async () => {
    const messages: ThreadMessageLike[] = [
      {
        content: [
          {
            text: "Your **Happy Diwali** post is ready!\n\n- Editable text\n- Editable shapes",
            type: "text",
          },
        ],
        role: "assistant",
        status: { reason: "stop", type: "complete" },
      },
    ]

    function RuntimeProvider() {
      const runtime = useLocalRuntime(noOpAdapter, {
        initialMessages: messages,
      })

      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <ThreadPrimitive.Messages
            components={{
              Message: () => (
                <MessagePrimitive.Root>
                  <MessagePrimitive.Parts>
                    {({ part }) =>
                      part.type === "text" ? <AssistantTextPart /> : null
                    }
                  </MessagePrimitive.Parts>
                </MessagePrimitive.Root>
              ),
            }}
          />
        </AssistantRuntimeProvider>
      )
    }

    const { container } = render(<RuntimeProvider />)

    await waitFor(() =>
      expect(screen.getByText("Happy Diwali").tagName).toBe("STRONG")
    )
    expect(screen.getByRole("list")).toBeTruthy()
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
    expect(container.textContent).not.toContain("**")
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
