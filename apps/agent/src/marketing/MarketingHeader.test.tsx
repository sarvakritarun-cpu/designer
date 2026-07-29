// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { MarketingHeader } from "./MarketingHeader"

afterEach(cleanup)

describe("MarketingHeader", () => {
  it("uses the complete Sarvakrit Designer brand treatment", () => {
    render(<MarketingHeader isAuthenticated={false} />)

    const homeLink = screen.getByRole("link", {
      name: "Sarvakrit Designer home",
    })
    expect(homeLink.textContent).toContain("Sarvakrit Designer")
    expect(homeLink.querySelector("img")).toBeTruthy()
  })
})
