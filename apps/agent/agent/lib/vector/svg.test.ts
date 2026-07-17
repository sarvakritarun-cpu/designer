import { describe, expect, it } from "vitest"

import { canonicalizeVectorSvg, scaleCanonicalVectorSvg } from "./svg"

describe("canonicalizeVectorSvg", () => {
  it("flattens groups, transforms, styles, and basic shapes into editable paths", () => {
    const result = canonicalizeVectorSvg(`
      <svg viewBox="10 20 100 80" preserveAspectRatio="xMidYMid meet" style="display:block" xmlns="http://www.w3.org/2000/svg">
        <metadata><vendor:document xmlns:vendor="https://example.com">ignored</vendor:document></metadata>
        <title>Ignored semantic label</title>
        <g transform="translate(5 2)" fill="#ff0000">
          <rect x="10" y="20" width="20" height="10" rx="2" />
          <circle cx="50" cy="40" r="8" style="fill:#00ff00;stroke:#000000;stroke-width:2" />
        </g>
      </svg>
    `)

    expect(result).toMatchObject({ height: 80, pathCount: 2, width: 100 })
    expect(result.svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    expect(result.svg.match(/<path /g)).toHaveLength(2)
    expect(result.svg).not.toContain("<g")
    expect(result.svg).not.toContain("transform=")
  })

  it("rejects active, referenced, and unsupported SVG content", () => {
    expect(() =>
      canonicalizeVectorSvg(
        '<!DOCTYPE svg><svg viewBox="0 0 10 10"><path d="M0 0L1 1"/></svg>'
      )
    ).toThrow(/prohibited/i)
    expect(() =>
      canonicalizeVectorSvg(
        '<svg viewBox="0 0 10 10"><image href="https://example.com/a.png"/></svg>'
      )
    ).toThrow(/image/i)
    expect(() =>
      canonicalizeVectorSvg(
        '<svg viewBox="0 0 10 10"><path d="M0 0L1 1" fill="url(#paint)"/></svg>'
      )
    ).toThrow(/paint/i)
    expect(() =>
      canonicalizeVectorSvg(
        '<svg viewBox="0 0 10 10" style="display:none"><path d="M0 0L1 1"/></svg>'
      )
    ).toThrow(/display/i)
  })

  it("uniformly scales the canonical path geometry and frame", () => {
    const result = scaleCanonicalVectorSvg(
      '<svg viewBox="0 0 100 50"><path d="M0 0L100 50Z" fill="#112233"/></svg>',
      400
    )

    expect(result).toMatchObject({ height: 200, pathCount: 1, width: 400 })
    expect(result.svg).toContain('viewBox="0 0 400 200"')
    expect(result.svg).toContain("L400 200")
  })

  it("rejects vectors that exceed the editable path budget", () => {
    const paths = Array.from(
      { length: 121 },
      (_, index) => `<path d="M${index} 0L${index} 1"/>`
    ).join("")

    expect(() =>
      canonicalizeVectorSvg(`<svg viewBox="0 0 200 200">${paths}</svg>`)
    ).toThrow(/more than 120/i)
  })
})
