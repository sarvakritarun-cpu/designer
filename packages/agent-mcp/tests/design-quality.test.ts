import { describe, expect, it } from "vitest"

import {
  type DesignIntent,
  type RenderDesignNodeInput,
  validateSocialPostDesign,
} from "../src/design-quality"

const intent: DesignIntent = {
  audience: "People celebrating Labour Day",
  contentHierarchy: ["Happy Labour Day", "Honor every contribution"],
  focalPoint: "The Labour Day headline",
  layoutStrategy: "editorial",
  primaryMessage: "Happy Labour Day",
  purpose: "Create a celebratory social post",
  tone: ["bold", "respectful"],
}

function solid(r: number, g: number, b: number) {
  return [{ color: { b, g, r }, type: "SOLID" }]
}

function strongDesign(): RenderDesignNodeInput {
  return {
    children: [
      {
        height: 220,
        props: {
          fills: solid(1, 1, 1),
          fontFamily: "Montserrat",
          fontSize: 112,
          fontWeight: 700,
          text: "HAPPY LABOUR DAY",
          textAutoResize: "HEIGHT",
        },
        type: "TEXT",
        width: 888,
        x: 96,
        y: 120,
      },
      {
        height: 96,
        props: {
          fills: solid(0.87, 0.9, 0.94),
          fontFamily: "Inter",
          fontSize: 36,
          fontWeight: 500,
          text: "Honor every contribution.",
          textAutoResize: "HEIGHT",
        },
        type: "TEXT",
        width: 720,
        x: 96,
        y: 420,
      },
      {
        height: 248,
        props: { fills: solid(0.91, 0.42, 0.32) },
        type: "RECTANGLE",
        width: 620,
        x: 96,
        y: 624,
      },
    ],
    height: 1080,
    props: {
      clipsContent: true,
      fills: solid(0.08, 0.12, 0.16),
      name: "Labour Day social post",
    },
    type: "FRAME",
    width: 1080,
  }
}

describe("social-post design quality", () => {
  it("accepts a readable, contained composition with strong hierarchy", () => {
    const report = validateSocialPostDesign(strongDesign(), intent)

    expect(report.passed).toBe(true)
    expect(report.score).toBe(100)
    expect(report.metrics).toMatchObject({
      largestFontSize: 112,
      nodeCount: 4,
      smallestFontSize: 36,
      textNodeCount: 2,
    })
    expect(report.issues).toEqual([])
  })

  it("rejects the tiny, unclipped, weakly hierarchical failure mode", () => {
    const design = strongDesign()
    design.props = { ...design.props, clipsContent: false }
    design.children = [
      {
        height: 520,
        props: { fills: solid(0.16, 0.27, 0.32) },
        type: "RECTANGLE",
        width: 520,
        x: 280,
        y: 280,
      },
      {
        height: 280,
        props: { fills: solid(0.2, 0.7, 0.64) },
        type: "ELLIPSE",
        width: 280,
        x: -80,
        y: 180,
      },
      {
        height: 80,
        props: {
          fills: solid(1, 1, 1),
          fontFamily: "Montserrat",
          fontSize: 42,
          fontWeight: 700,
          text: "HAPPY LABOUR DAY",
        },
        type: "TEXT",
        width: 360,
        x: 360,
        y: 460,
      },
      {
        height: 24,
        props: {
          fills: solid(1, 1, 1),
          fontFamily: "Inter",
          fontSize: 14,
          text: "Honoring every hardworking hand.",
        },
        type: "TEXT",
        width: 320,
        x: 380,
        y: 570,
      },
    ]

    const report = validateSocialPostDesign(design, intent)
    const codes = report.issues.map(({ code }) => code)

    expect(report.passed).toBe(false)
    expect(codes).toContain("FRAME_MUST_CLIP_CONTENT")
    expect(codes).toContain("TEXT_TOO_SMALL")
    expect(codes).toContain("WEAK_PRIMARY_HIERARCHY")
  })

  it("rejects missing content, unsafe text, and overlapping text", () => {
    const design = strongDesign()
    const [headline, supporting] = design.children ?? []
    headline.x = 24
    headline.y = 24
    supporting.x = 100
    supporting.y = 180

    const report = validateSocialPostDesign(design, {
      ...intent,
      primaryMessage: "A message that is not rendered",
    })
    const codes = report.issues.map(({ code }) => code)

    expect(report.passed).toBe(false)
    expect(codes).toContain("PRIMARY_MESSAGE_MISSING")
    expect(codes).toContain("TEXT_OUTSIDE_SAFE_AREA")
    expect(codes).toContain("TEXT_OVERLAP")
  })

  it("rejects text with less than 3:1 estimated contrast", () => {
    const design = strongDesign()
    const headline = design.children?.[0]
    if (!headline?.props) {
      throw new Error("expected headline")
    }
    headline.props.fills = solid(0.1, 0.14, 0.18)

    const report = validateSocialPostDesign(design, intent)

    expect(report.passed).toBe(false)
    expect(report.issues).toContainEqual(
      expect.objectContaining({
        code: "LOW_TEXT_CONTRAST",
        severity: "error",
      })
    )
  })

  it("rejects text boxes that are too short for their estimated content", () => {
    const design = strongDesign()
    const supporting = design.children?.[1]
    if (!supporting?.props) {
      throw new Error("expected supporting text")
    }
    supporting.props.textAutoResize = "NONE"
    supporting.props.text =
      "Honor every contribution and every person whose work moves the world forward."
    supporting.width = 280
    supporting.height = 40

    const report = validateSocialPostDesign(design, intent)

    expect(report.passed).toBe(false)
    expect(report.issues).toContainEqual(
      expect.objectContaining({ code: "TEXT_MAY_OVERFLOW" })
    )
  })
})
