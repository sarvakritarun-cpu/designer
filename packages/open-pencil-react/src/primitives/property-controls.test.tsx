import { fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"

import { createEditor } from "@open-pencil/core/editor"

import { OpenPencilProvider } from "../editor"
import { MIXED } from "../controls"
import { AppearanceControlsRoot } from "./AppearanceControls"
import { AlignmentControlsRoot } from "./AlignmentControls"
import { ColorInputRoot } from "./ColorPicker"
import { PropertyListRoot } from "./PropertyList"
import { TypographyControlsRoot } from "./TypographyControls"
import {
  ScrubInputDisplay,
  ScrubInputField,
  ScrubInputRoot,
} from "./ScrubInput"

function wrapper(editor: ReturnType<typeof createEditor>) {
  return function TestWrapper({ children }: { children: ReactNode }) {
    return <OpenPencilProvider editor={editor}>{children}</OpenPencilProvider>
  }
}

describe("Phase 8 property primitives", () => {
  it("edits and commits scrub input values", () => {
    const onChange = vi.fn()
    const onCommit = vi.fn()

    render(
      <ScrubInputRoot
        max={20}
        min={0}
        onChange={onChange}
        onCommit={onCommit}
        value={MIXED}
      >
        {({ actions }) => (
          <>
            <button onClick={actions.startEdit} type="button">
              edit
            </button>
            <ScrubInputDisplay data-testid="display" />
            <ScrubInputField aria-label="value" />
          </>
        )}
      </ScrubInputRoot>
    )

    expect(screen.getByTestId("display").textContent).toBe("Mixed")
    fireEvent.click(screen.getByRole("button", { name: "edit" }))
    fireEvent.change(screen.getByLabelText("value"), {
      target: { value: "24" },
    })
    fireEvent.keyDown(screen.getByLabelText("value"), { code: "Enter" })

    expect(onChange).toHaveBeenLastCalledWith(20)
    expect(onCommit).toHaveBeenCalledWith(20, 0)
  })

  it("restores a scrub input preview when editing is cancelled", () => {
    const onChange = vi.fn()

    render(
      <ScrubInputRoot onChange={onChange} value={40}>
        {({ actions }) => (
          <>
            <button onClick={actions.startEdit} type="button">
              edit opacity
            </button>
            <ScrubInputDisplay />
            <ScrubInputField aria-label="opacity" />
          </>
        )}
      </ScrubInputRoot>
    )

    fireEvent.click(screen.getByRole("button", { name: "edit opacity" }))
    fireEvent.change(screen.getByLabelText("opacity"), {
      target: { value: "75" },
    })
    fireEvent.keyDown(screen.getByLabelText("opacity"), { code: "Escape" })

    expect(onChange).toHaveBeenLastCalledWith(40)
  })

  it("parses color input hex while preserving alpha", () => {
    const onUpdate = vi.fn()

    render(
      <ColorInputRoot color={{ a: 0.5, b: 0, g: 0, r: 0 }} onUpdate={onUpdate}>
        {({ actions }) => (
          <button
            onClick={() => actions.updateFromHex("#336699")}
            type="button"
          >
            update
          </button>
        )}
      </ColorInputRoot>
    )

    fireEvent.click(screen.getByRole("button", { name: "update" }))
    expect(onUpdate).toHaveBeenCalledWith({
      a: 0.5,
      b: 0.6,
      g: 0.4,
      r: 0.2,
    })
  })

  it("updates property-list fills for the selected node", () => {
    const editor = createEditor()
    const id = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    editor.select([id])
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <PropertyListRoot propKey="fills">
          {({ actions }) => (
            <button
              onClick={() =>
                actions.patch(0, {
                  color: { a: 1, b: 1, g: 0, r: 0 },
                })
              }
              type="button"
            >
              patch
            </button>
          )}
        </PropertyListRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "patch" }))
    expect(editor.getNode(id)?.fills[0]?.color).toEqual({
      a: 1,
      b: 1,
      g: 0,
      r: 0,
    })
  })

  it("reorders property-list fills in one undoable update", () => {
    const editor = createEditor()
    const id = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    const first = {
      color: { a: 1, b: 0, g: 0, r: 1 },
      opacity: 1,
      type: "SOLID" as const,
      visible: true,
    }
    const second = {
      color: { a: 1, b: 1, g: 0, r: 0 },
      opacity: 1,
      type: "SOLID" as const,
      visible: true,
    }
    editor.updateNode(id, { fills: [first, second] })
    editor.select([id])
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <PropertyListRoot propKey="fills">
          {({ actions }) => (
            <button onClick={() => actions.reorder(0, 1)} type="button">
              reorder
            </button>
          )}
        </PropertyListRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "reorder" }))
    expect(editor.getNode(id)?.fills.map((fill) => fill.color)).toEqual([
      second.color,
      first.color,
    ])
    expect(editor.undo.undoLabel).toBe("Reorder fills")

    editor.undo.undo()
    expect(editor.getNode(id)?.fills.map((fill) => fill.color)).toEqual([
      first.color,
      second.color,
    ])
  })

  it("appends matching multi-selection fills and replaces mixed fills", () => {
    const editor = createEditor()
    const firstId = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    const secondId = editor.createShape("RECTANGLE", 120, 0, 100, 80)
    const addedFill = {
      color: { a: 1, b: 0, g: 0, r: 1 },
      opacity: 1,
      type: "SOLID" as const,
      visible: true,
    }
    editor.select([firstId, secondId])
    const Wrapper = wrapper(editor)

    const { rerender } = render(
      <Wrapper>
        <PropertyListRoot propKey="fills">
          {({ actions }) => (
            <button onClick={() => actions.add(addedFill)} type="button">
              add fill to selection
            </button>
          )}
        </PropertyListRoot>
      </Wrapper>
    )

    fireEvent.click(
      screen.getByRole("button", { name: "add fill to selection" })
    )
    expect(editor.getNode(firstId)?.fills).toHaveLength(2)
    expect(editor.getNode(secondId)?.fills).toHaveLength(2)

    editor.updateNode(secondId, {
      fills: [{ ...addedFill, color: { ...addedFill.color, b: 1 } }],
    })
    rerender(
      <Wrapper>
        <PropertyListRoot propKey="fills">
          {({ actions }) => (
            <button onClick={() => actions.add(addedFill)} type="button">
              replace mixed fills
            </button>
          )}
        </PropertyListRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "replace mixed fills" }))
    expect(editor.getNode(firstId)?.fills).toEqual([addedFill])
    expect(editor.getNode(secondId)?.fills).toEqual([addedFill])
  })

  it("exposes appearance control actions", () => {
    const editor = createEditor()
    const id = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    editor.select([id])
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <AppearanceControlsRoot>
          {({ actions, hasCornerRadius }) => (
            <button
              disabled={!hasCornerRadius}
              onClick={() => actions.updateCornerProp("cornerRadius", 18)}
              type="button"
            >
              radius
            </button>
          )}
        </AppearanceControlsRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "radius" }))
    expect(editor.getNode(id)?.cornerRadius).toBe(18)
  })

  it("exposes alignment capabilities and applies an alignment action", () => {
    const editor = createEditor()
    const frame = editor.createShape("FRAME", 0, 0, 300, 200)
    const id = editor.createShape("TEXT", 40, 30, 100, 40, frame)
    editor.select([id])
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <AlignmentControlsRoot reference="parent">
          {({ actions, capability, referenceCapabilities }) => (
            <button
              disabled={!capability.enabled}
              onClick={() => actions.align("right")}
              type="button"
            >
              {referenceCapabilities.selection.enabled ? "unexpected" : "align"}
            </button>
          )}
        </AlignmentControlsRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "align" }))
    expect(editor.getNode(id)?.x).toBe(200)
  })

  it("exposes text alignment values and actions", () => {
    const editor = createEditor()
    const id = editor.createShape("TEXT", 0, 0, 200, 100)
    editor.select([id])
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <TypographyControlsRoot>
          {({ actions, textAlignHorizontal, textAlignVertical }) => (
            <button
              onClick={() => {
                actions.align("CENTER")
                actions.alignVertical("BOTTOM")
              }}
              type="button"
            >
              {String(textAlignHorizontal)} {String(textAlignVertical)}
            </button>
          )}
        </TypographyControlsRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "LEFT TOP" }))
    expect(editor.getNode(id)).toMatchObject({
      textAlignHorizontal: "CENTER",
      textAlignVertical: "BOTTOM",
    })
  })
})
