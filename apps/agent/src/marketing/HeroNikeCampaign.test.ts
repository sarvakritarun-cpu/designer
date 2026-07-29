import { describe, expect, it } from "vitest"

import {
  NIKE_ACTIVITY_DEFINITIONS,
  NIKE_FIRST_FOOTER_LAYOUT,
  NIKE_FIRST_SHOE_LAYOUT,
  NIKE_FRAME_DEFINITIONS,
  NIKE_STAGE_ORDER,
  nikeActivityState,
  nikeStageIndex,
  shouldShowNikePlanner,
} from "./HeroNikeCampaign"

describe("Nike campaign demo", () => {
  it("defines two distinct square social posts", () => {
    expect(NIKE_FRAME_DEFINITIONS).toHaveLength(2)
    expect(
      NIKE_FRAME_DEFINITIONS.map(({ height, width }) => ({ height, width }))
    ).toEqual([
      { height: 1080, width: 1080 },
      { height: 1080, width: 1080 },
    ])
    expect(NIKE_FRAME_DEFINITIONS[1].x).toBeGreaterThan(
      NIKE_FRAME_DEFINITIONS[0].x + NIKE_FRAME_DEFINITIONS[0].width
    )
  })

  it("keeps the first shoe fully inside its post without cropping", () => {
    const frame = NIKE_FRAME_DEFINITIONS[0]

    expect(NIKE_FIRST_SHOE_LAYOUT.x).toBeGreaterThan(0)
    expect(NIKE_FIRST_SHOE_LAYOUT.y).toBeGreaterThan(0)
    expect(
      NIKE_FIRST_SHOE_LAYOUT.x + NIKE_FIRST_SHOE_LAYOUT.width
    ).toBeLessThan(frame.width)
    expect(
      NIKE_FIRST_SHOE_LAYOUT.y + NIKE_FIRST_SHOE_LAYOUT.height
    ).toBeLessThan(frame.height)
    expect(
      NIKE_FIRST_SHOE_LAYOUT.width / NIKE_FIRST_SHOE_LAYOUT.height
    ).toBeCloseTo(800 / 587, 2)
    expect(
      NIKE_FIRST_FOOTER_LAYOUT.y -
        (NIKE_FIRST_SHOE_LAYOUT.y + NIKE_FIRST_SHOE_LAYOUT.height)
    ).toBeGreaterThanOrEqual(24)
    expect(
      NIKE_FIRST_FOOTER_LAYOUT.y + NIKE_FIRST_FOOTER_LAYOUT.height
    ).toBeLessThan(frame.height)
  })

  it("finishes the prompt before opening the planner", () => {
    expect(nikeStageIndex("typing")).toBeLessThan(nikeStageIndex("submitted"))
    expect(nikeStageIndex("submitted")).toBeLessThan(nikeStageIndex("planning"))
    expect(
      shouldShowNikePlanner({
        plannerItemCount: 0,
        progressStage: "typing",
      })
    ).toBe(false)
    expect(
      shouldShowNikePlanner({
        plannerItemCount: 0,
        progressStage: "submitted",
      })
    ).toBe(false)
    expect(
      shouldShowNikePlanner({
        plannerItemCount: 0,
        progressStage: "planning",
      })
    ).toBe(true)
  })

  it("orders every planner activity after planning and before completion", () => {
    const activityIndexes = NIKE_ACTIVITY_DEFINITIONS.map(({ stage }) =>
      nikeStageIndex(stage)
    )

    expect(activityIndexes).toEqual([...activityIndexes].sort((a, b) => a - b))
    expect(activityIndexes[0]).toBe(nikeStageIndex("planning"))
    expect(activityIndexes.at(-1)).toBeLessThan(nikeStageIndex("complete"))
    expect(new Set(activityIndexes).size).toBe(activityIndexes.length)
    expect(NIKE_STAGE_ORDER.at(-1)).toBe("complete")
  })

  it("presents activity rows as pending, active, and complete in sequence", () => {
    expect(
      nikeActivityState({
        activityStage: "post-one",
        paused: false,
        progressStage: "structure",
      })
    ).toBe("pending")
    expect(
      nikeActivityState({
        activityStage: "post-one",
        paused: false,
        progressStage: "post-one",
      })
    ).toBe("active")
    expect(
      nikeActivityState({
        activityStage: "post-one",
        paused: false,
        progressStage: "post-two",
      })
    ).toBe("complete")
    expect(
      nikeActivityState({
        activityStage: "post-one",
        paused: true,
        progressStage: "post-one",
      })
    ).toBe("pending")
  })
})
