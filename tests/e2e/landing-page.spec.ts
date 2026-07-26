import { expect, test } from "@playwright/test"
import axe from "axe-core"

const excludedMarketingTerms = [
  "UI/UX",
  "wireframe",
  "prototype",
  "Figma replacement",
  "developer handoff",
]

test.describe("public graphic-design landing page", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto("/")
  })

  test("communicates the product promise and shared production formats", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Create scroll-stopping graphics from a simple prompt.",
      })
    ).toBeVisible()
    await expect(
      page.getByText("Your AI graphic designer").first()
    ).toBeVisible()

    for (const dimension of [
      "1280 × 720",
      "1080 × 1080",
      "1080 × 1920",
      "1200 × 628",
    ]) {
      await expect(page.getByText(dimension).first()).toBeVisible()
    }

    const copy = await page.locator("body").innerText()
    for (const excludedTerm of excludedMarketingTerms) {
      expect(copy.toLowerCase()).not.toContain(excludedTerm.toLowerCase())
    }
  })

  test("connects navigation, FAQ, and protected designer entry", async ({
    page,
  }) => {
    await expect(
      page.getByRole("link", { name: "Start designing" }).first()
    ).toHaveAttribute("href", "/design")

    await page.getByRole("link", { name: "See how it works" }).click()
    await expect(page).toHaveURL(/#how-it-works$/)

    await page.getByRole("link", { name: "FAQ", exact: true }).click()
    await page
      .getByRole("button", { name: "Which sizes are supported?" })
      .click()
    await expect(
      page.getByText("The launch formats are 1280 × 720")
    ).toBeVisible()

    await page.goto("/design")
    await expect(page).toHaveURL(/\/sign-in\?callbackURL=%2Fdesign$/)
  })

  test("persists a theme choice and avoids narrow-screen overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    await page.getByRole("button", { name: "Theme: System" }).click()
    await page.getByRole("menuitemradio", { name: "Dark" }).click()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("theme")))
      .toBe("dark")

    await page.reload()
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
    expect(overflow).toBeLessThanOrEqual(1)

    await page.getByRole("button", { name: "Open navigation" }).click()
    await expect(
      page.getByRole("navigation", { name: "Mobile navigation" })
    ).toBeVisible()
  })

  test("has no automatically detectable accessibility violations", async ({
    page,
  }) => {
    await page.addScriptTag({ content: axe.source })
    const results = await page.evaluate(async () => {
      return window.axe.run(document, {
        rules: {
          "color-contrast": { enabled: true },
        },
      })
    })

    expect(
      results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target),
      }))
    ).toEqual([])
  })
})
