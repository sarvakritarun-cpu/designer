import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react"
import { useState } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { Fill } from "@open-pencil/core/scene-graph"

import { FontPickerRoot } from "./FontPicker"
import {
  GradientEditorRoot,
  GradientEditorStop,
  useGradientStops,
} from "./GradientEditor"

afterEach(cleanup)

const gradientFill: Fill = {
  color: { a: 1, b: 0, g: 0, r: 0 },
  gradientStops: [
    { color: { a: 1, b: 0, g: 0, r: 1 }, position: 0 },
    { color: { a: 1, b: 1, g: 0, r: 0 }, position: 1 },
  ],
  gradientTransform: { m00: 1, m01: 0, m02: 0, m10: 0, m11: 0, m12: 0.5 },
  opacity: 1,
  type: "GRADIENT_LINEAR",
  visible: true,
}

describe("font picker primitives", () => {
  it("loads, filters, and selects font families", async () => {
    const listFamilies = vi.fn(async () => ["Inter", "JetBrains Mono"])

    function Harness() {
      const [value, setValue] = useState("Inter")
      return (
        <FontPickerRoot
          defaultOpen
          listFamilies={listFamilies}
          onSelect={setValue}
          value={value}
        >
          {({ actions, filtered, searchTerm, value }) => (
            <div>
              <div data-testid="value">{value}</div>
              <input
                aria-label="search"
                onChange={(event) => actions.setSearchTerm(event.target.value)}
                value={searchTerm}
              />
              {filtered.map((option) => (
                <button
                  key={option.family}
                  onClick={() => actions.select(option.family)}
                  type="button"
                >
                  {option.family}
                </button>
              ))}
            </div>
          )}
        </FontPickerRoot>
      )
    }

    render(<Harness />)

    await waitFor(() => expect(listFamilies).toHaveBeenCalledTimes(1))
    fireEvent.change(screen.getByLabelText("search"), {
      target: { value: "mono" },
    })
    fireEvent.click(screen.getByRole("button", { name: "JetBrains Mono" }))

    expect(screen.getByTestId("value").textContent).toBe("JetBrains Mono")
  })

  it("requests local font access when permission is prompt", async () => {
    let accessState: "granted" | "prompt" = "prompt"
    const localFontAccess = {
      load: vi.fn(async () => {
        accessState = "granted"
        return ["Local Font"]
      }),
      state: () => accessState,
    }

    render(
      <FontPickerRoot
        defaultOpen
        listFamilies={vi.fn(async () => [])}
        localFontAccess={localFontAccess}
        value=""
      >
        {({ filtered }) => (
          <div>{filtered.map((option) => option.family).join(",")}</div>
        )}
      </FontPickerRoot>
    )

    await waitFor(() => expect(localFontAccess.load).toHaveBeenCalledTimes(1))
    expect(screen.getByText("Local Font")).toBeTruthy()
  })
})

describe("gradient editor primitives", () => {
  it("edits gradient stops and subtype", () => {
    let currentFill = gradientFill
    const onUpdate = vi.fn((fill: Fill) => {
      currentFill = fill
    })
    const { result, rerender } = renderHook(
      ({ fill }) => useGradientStops(fill, onUpdate),
      { initialProps: { fill: currentFill } }
    )

    act(() => result.current.actions.addStop())
    rerender({ fill: currentFill })
    expect(currentFill.gradientStops).toHaveLength(3)

    act(() => result.current.actions.updateStopPosition(1, 150))
    rerender({ fill: currentFill })
    expect(currentFill.gradientStops?.[1]?.position).toBe(1)

    act(() => result.current.actions.updateStopOpacity(1, -20))
    rerender({ fill: currentFill })
    expect(currentFill.gradientStops?.[1]?.color.a).toBe(0)

    act(() => result.current.actions.setSubtype("GRADIENT_RADIAL"))
    expect(currentFill.type).toBe("GRADIENT_RADIAL")
  })

  it("exposes scoped stop actions through render props", () => {
    function Harness() {
      const [fill, setFill] = useState(gradientFill)
      return (
        <GradientEditorRoot fill={fill} onUpdate={setFill}>
          {({ actions, activeStopIndex, stops }) => (
            <div>
              <div data-testid="count">{stops.length}</div>
              <button onClick={actions.addStop} type="button">
                add stop
              </button>
              <GradientEditorStop index={activeStopIndex}>
                {({ actions: stopActions }) => (
                  <button
                    onClick={() => stopActions.updateColor("#336699")}
                    type="button"
                  >
                    color stop
                  </button>
                )}
              </GradientEditorStop>
            </div>
          )}
        </GradientEditorRoot>
      )
    }

    render(<Harness />)

    fireEvent.click(screen.getByRole("button", { name: "add stop" }))
    fireEvent.click(screen.getByRole("button", { name: "color stop" }))

    expect(screen.getByTestId("count").textContent).toBe("3")
  })

  it("does not remove below two stops", () => {
    const onUpdate = vi.fn()
    const { result } = renderHook(() =>
      useGradientStops(gradientFill, onUpdate)
    )

    act(() => result.current.actions.removeStop(0))

    expect(onUpdate).not.toHaveBeenCalled()
  })

  it("adds a stop at the pointer position with an interpolated color", () => {
    let currentFill = gradientFill
    const onUpdate = vi.fn((fill: Fill) => {
      currentFill = fill
    })
    const { result, rerender } = renderHook(
      ({ fill }) => useGradientStops(fill, onUpdate),
      { initialProps: { fill: currentFill } }
    )

    act(() => result.current.actions.addStopAt(0.5))
    rerender({ fill: currentFill })

    expect(currentFill.gradientStops).toHaveLength(3)
    expect(currentFill.gradientStops?.[1]).toEqual({
      color: { a: 1, b: 0.5, g: 0, r: 0.5 },
      position: 0.5,
    })
    expect(result.current.activeStopIndex).toBe(1)
  })

  it("keeps crossed stops sorted and preserves the active stop", () => {
    let currentFill: Fill = {
      ...gradientFill,
      gradientStops: [
        { color: { a: 1, b: 0, g: 0, r: 1 }, position: 0 },
        { color: { a: 1, b: 0, g: 1, r: 0 }, position: 0.4 },
        { color: { a: 1, b: 1, g: 0, r: 0 }, position: 0.8 },
      ],
    }
    const onUpdate = vi.fn((fill: Fill) => {
      currentFill = fill
    })
    const { result, rerender } = renderHook(
      ({ fill }) => useGradientStops(fill, onUpdate),
      { initialProps: { fill: currentFill } }
    )

    act(() => {
      result.current.actions.selectStop(1)
      result.current.actions.updateStopPosition(1, 90)
    })
    rerender({ fill: currentFill })

    expect(currentFill.gradientStops?.map((stop) => stop.position)).toEqual([
      0, 0.8, 0.9,
    ])
    expect(result.current.activeStopIndex).toBe(2)

    act(() => result.current.actions.removeStop(0))
    rerender({ fill: currentFill })
    expect(result.current.activeStopIndex).toBe(1)
  })

  it("previews a drag and commits it as one sorted interaction", () => {
    const onPreview = vi.fn()
    const onCommit = vi.fn()
    const onUpdate = vi.fn()
    const { result } = renderHook(() =>
      useGradientStops(gradientFill, onUpdate, { onCommit, onPreview })
    )

    act(() => {
      result.current.actions.beginStopDrag(0)
      result.current.actions.dragStop(0, 0.8)
      result.current.actions.dragStop(0, 0.9)
      result.current.actions.endStopDrag(0)
    })

    expect(onPreview).toHaveBeenCalledTimes(2)
    expect(onCommit).toHaveBeenCalledTimes(1)
    const [nextFill, previousFill, label] = onCommit.mock.calls[0]
    expect(
      nextFill.gradientStops.map((stop: { position: number }) => stop.position)
    ).toEqual([0.9, 1])
    expect(previousFill.gradientStops[0].position).toBe(0)
    expect(label).toBe("Move gradient stop")
    expect(onUpdate).not.toHaveBeenCalled()
  })

  it("restores the original fill when a pointer drag is cancelled", () => {
    const onPreview = vi.fn()
    const { result } = renderHook(() =>
      useGradientStops(gradientFill, vi.fn(), { onPreview })
    )

    act(() => {
      result.current.actions.beginStopDrag(0)
      result.current.actions.dragStop(0, 0.6)
      result.current.actions.cancelStopDrag()
    })

    expect(onPreview).toHaveBeenCalledTimes(2)
    expect(onPreview.mock.calls[1][0].gradientStops[0].position).toBe(0)
  })
})
