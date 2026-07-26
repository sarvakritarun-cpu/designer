// @vitest-environment jsdom

import type { ReactElement, ReactNode } from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { DEFAULT_DESIGNER_MODEL_ID } from "@workspace/agent-contracts"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const assistantEvents = vi.hoisted(() => ({
  runStart: null as (() => void) | null,
}))

vi.mock("@assistant-ui/react", async () => {
  const React = await import("react")
  const ModalContext = React.createContext<{
    onOpenChange: (open: boolean) => void
    open: boolean
  }>({
    onOpenChange: () => undefined,
    open: false,
  })

  function Root({
    children,
    onOpenChange,
    open,
  }: {
    children: ReactNode
    onOpenChange: (open: boolean) => void
    open: boolean
  }) {
    return React.createElement(
      ModalContext.Provider,
      { value: { onOpenChange, open } },
      children
    )
  }

  function Anchor({
    children,
    className,
  }: {
    children: ReactNode
    className?: string
  }) {
    return React.createElement("div", { className }, children)
  }

  function Trigger({ children }: { asChild?: boolean; children: ReactNode }) {
    const modal = React.useContext(ModalContext)
    const child = React.Children.only(children) as ReactElement<{
      onClick?: () => void
    }>

    return React.cloneElement(child, {
      "data-state": modal.open ? "open" : "closed",
      onClick: () => {
        child.props.onClick?.()
        modal.onOpenChange(!modal.open)
      },
    } as Partial<typeof child.props>)
  }

  function Content({ children }: { children: ReactNode }) {
    const modal = React.useContext(ModalContext)
    return modal.open
      ? React.createElement(
          "div",
          { "data-testid": "assistant-modal" },
          children
        )
      : null
  }

  return {
    AssistantModalPrimitive: {
      Anchor,
      Content,
      Root,
      Trigger,
    },
    useAui: () => ({
      on: (eventName: string, handler: () => void) => {
        if (eventName === "thread.runStart") {
          assistantEvents.runStart = handler
        }
        return () => {
          if (assistantEvents.runStart === handler) {
            assistantEvents.runStart = null
          }
        }
      },
    }),
  }
})

vi.mock("./DesignerThread", async () => {
  const React = await import("react")
  return {
    DesignerThread: () =>
      React.createElement("div", { "data-testid": "designer-thread" }),
  }
})

import { DesignerAssistantSurface } from "./DesignerAssistantSurface"

describe("DesignerAssistantSurface", () => {
  beforeEach(() => {
    window.localStorage.clear()
    assistantEvents.runStart = null
  })

  afterEach(cleanup)

  it("moves between modal and dock without replacing the assistant thread", () => {
    render(
      <DesignerAssistantSurface
        approvalErrorVersion={0}
        error={null}
        onFormatChange={() => undefined}
        onModelChange={() => undefined}
        selectedFormat="auto"
        selectedModelId={DEFAULT_DESIGNER_MODEL_ID}
        tokenUsage={undefined}
      />
    )

    fireEvent.click(screen.getByRole("button", { name: "Open Designer AI" }))
    expect(screen.getByTestId("assistant-modal")).toBeTruthy()
    expect(screen.queryByText("Designer AI")).toBeNull()
    expect(screen.queryByRole("status")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Expand assistant" }))
    expect(screen.queryByTestId("assistant-modal")).toBeNull()
    expect(
      screen.getByRole("complementary", { name: "Designer AI" })
    ).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Collapse assistant" }))
    expect(screen.getByTestId("assistant-modal")).toBeTruthy()
    expect(
      screen.queryByRole("complementary", { name: "Designer AI" })
    ).toBeNull()
  })

  it("auto-opens the modal when a run starts", () => {
    render(
      <DesignerAssistantSurface
        approvalErrorVersion={0}
        error={null}
        onFormatChange={() => undefined}
        onModelChange={() => undefined}
        selectedFormat="auto"
        selectedModelId={DEFAULT_DESIGNER_MODEL_ID}
        tokenUsage={undefined}
      />
    )

    expect(screen.queryByTestId("assistant-modal")).toBeNull()
    act(() => assistantEvents.runStart?.())
    expect(screen.getByTestId("assistant-modal")).toBeTruthy()
  })

  it("persists dock mode and supports keyboard resizing", () => {
    window.localStorage.setItem("designer.ai.surface-mode", "dock")
    render(
      <DesignerAssistantSurface
        approvalErrorVersion={0}
        error={null}
        onFormatChange={() => undefined}
        onModelChange={() => undefined}
        selectedFormat="auto"
        selectedModelId={DEFAULT_DESIGNER_MODEL_ID}
        tokenUsage={undefined}
      />
    )

    const dock = screen.getByRole("complementary", { name: "Designer AI" })
    expect(dock.style.width).toBe("440px")

    fireEvent.keyDown(
      screen.getByRole("separator", { name: "Resize assistant" }),
      { key: "ArrowLeft" }
    )

    expect(dock.style.width).toBe("456px")
    expect(window.localStorage.getItem("designer.ai.dock-width")).toBe("456")
  })
})
