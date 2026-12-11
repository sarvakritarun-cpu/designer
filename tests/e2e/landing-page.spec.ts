import { expect, test } from "@playwright/test"
import axe from "axe-core"

test.describe("public landing page", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto("/")
  })

  test("leads to the editor and mentions neither AI nor accounts", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Design posts, thumbnails, and ads in your browser",
      })
    ).toBeVisible()

    const startLinks = page.getByRole("link", { name: "Start designing" })
    await expect(startLinks).toHaveCount(3)
    for (const link of await startLinks.all()) {
      await expect(link).toHaveAttribute("href", "/design")
    }

    const copy = await page.locator("body").innerText()
    expect(copy).not.toMatch(/\b(AI|agents?|MCP|log ?in|sign in)\b/i)
  })

  test("navigates to its sections and opens a question", async ({ page }) => {
    await page.getByRole("link", { name: "See how it works" }).click()
    await expect(page).toHaveURL(/#how-it-works$/)

    const answer = page.getByText("PNG, JPG, WebP, SVG, or PDF. You can")
    await expect(answer).toBeHidden()
    await page.getByText("Which file types can I export?").click()
    await expect(answer).toBeVisible()
  })

  test("loads none of the editor", async ({ page }) => {
    const requests: string[] = []
    page.on("request", (request) => requests.push(request.url()))
    await page.reload({ waitUntil: "networkidle" })

    expect(
      requests.filter((url) => /canvaskit|Inter-|NotoNaskh/.test(url))
    ).toEqual([])
  })

  test("downloads only the pictures for the active theme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" })
    await page.goto("about:blank")
    const requests: string[] = []
    page.on("request", (request) => requests.push(request.url()))
    await page.goto("/", { waitUntil: "networkidle" })

    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
    expect(requests.some((url) => url.includes("hero-dark"))).toBe(true)
    expect(requests.some((url) => url.includes("hero-light"))).toBe(false)
  })

  test("fits a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })

  for (const colorScheme of ["light", "dark"] as const) {
    test(`has no detectable accessibility violations in ${colorScheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" })
      await page.reload()
      await page.addScriptTag({ content: axe.source })
      const results = await page.evaluate(() =>
        window.axe.run(document, {
          rules: { "color-contrast": { enabled: true } },
        })
      )

      expect(
        results.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          nodes: violation.nodes.map((node) => node.target),
        }))
      ).toEqual([])
    })
  }
})
