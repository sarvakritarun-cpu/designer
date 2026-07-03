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
})
