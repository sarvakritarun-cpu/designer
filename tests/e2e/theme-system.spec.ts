import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

async function waitForEditor(page: Page) {
  await page.goto("/design?test")
  await expect(page.getByTestId("open-pencil-canvas")).toHaveAttribute(
    "data-ready",
    "true"
  )
  await page.waitForFunction(() =>
    Boolean(window.openPencilReactPhase1?.editor)
  )
}

async function createSelectedRectangle(page: Page) {
  await page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const id = editor.createShape("RECTANGLE", 420, 180, 360, 420)
    editor.updateNode(id, { name: "Theme preview" })
    editor.select([id])
    editor.requestRender()
  })
  await expect(page.getByTestId("editor-inspector")).toBeVisible()
}

async function chooseTheme(page: Page, name: "Dark" | "Light" | "System") {
  await page.getByTestId("theme-menu-trigger").click()
  await page.getByRole("menuitemradio", { name }).press("Enter")
  await expect(page.locator("html")).toHaveAttribute(
    "data-theme",
    name === "Dark" ? "dark" : "light"
  )
}

test.describe("production editor theme system", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" })
    await page.addInitScript(() => {
      const resetKey = "open-pencil.theme-test-initialized"
      if (
        window.location.origin.startsWith("http://127.0.0.1") &&
        !window.sessionStorage.getItem(resetKey)
      ) {
        window.localStorage.removeItem("theme")
        window.sessionStorage.setItem(resetKey, "true")
      }
    })
  })

  test("defaults to System, follows OS changes, and applies the theme before React", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const recordTheme = () => {
        const theme = document.documentElement?.dataset.theme
        if (theme && !(window as Window & { firstTheme?: string }).firstTheme) {
          ;(window as Window & { firstTheme?: string }).firstTheme = theme
        }
      }
      const observer = new MutationObserver(recordTheme)
      observer.observe(document, {
        attributes: true,
        childList: true,
        subtree: true,
      })
    })

    await waitForEditor(page)

    await expect(page.locator("html")).toHaveClass(/light/)
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light")
    await expect(page.getByTestId("theme-menu-trigger")).toHaveAccessibleName(
      "Theme: System"
    )
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as Window & { firstTheme?: string }).firstTheme
        )
      )
      .toBe("light")

    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" })
    await expect(page.locator("html")).toHaveClass(/dark/)
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark")
  })

  test("offers Light, Dark, and System and persists an explicit preference", async ({
    page,
  }) => {
    await waitForEditor(page)
    const canvas = page.getByTestId("open-pencil-canvas")
    await canvas.evaluate((element) => {
      element.dataset.identity = "original"
    })

    await page.getByTestId("theme-menu-trigger").click()
    await expect(
      page.getByRole("menuitemradio", { name: "Light" })
    ).toBeVisible()
    await expect(
      page.getByRole("menuitemradio", { name: "Dark" })
    ).toBeVisible()
    await expect(
      page.getByRole("menuitemradio", { name: "System" })
    ).toBeVisible()
    await page.getByRole("menuitemradio", { name: "Dark" }).click()

    await expect(page.locator("html")).toHaveClass(/dark/)
    await expect(page.getByTestId("theme-menu-trigger")).toHaveAccessibleName(
      "Theme: Dark"
    )
    await expect(canvas).toHaveAttribute("data-identity", "original")
    await expect
      .poll(() => page.evaluate(() => window.localStorage.getItem("theme")))
      .toBe("dark")

    await page.reload()
    await expect(page.getByTestId("open-pencil-canvas")).toHaveAttribute(
      "data-ready",
      "true"
    )
    await expect(page.locator("html")).toHaveClass(/dark/)
    await expect(page.getByTestId("theme-menu-trigger")).toHaveAccessibleName(
      "Theme: Dark"
    )
  })

  test("keeps the CanvasKit workspace synchronized after theme and page changes", async ({
    page,
  }) => {
    await waitForEditor(page)
    await chooseTheme(page, "Dark")

    await expect
      .poll(() =>
        page.evaluate(
          () => window.openPencilReactPhase1?.editor.state.pageColor
        )
      )
      .toMatchObject({
        r: expect.closeTo(21 / 255, 3),
        g: expect.closeTo(20 / 255, 3),
        b: expect.closeTo(19 / 255, 3),
        a: 1,
      })

    await page.evaluate(() => {
      window.openPencilReactPhase1?.editor.addPage("Dark page")
    })
    await expect
      .poll(() =>
        page.evaluate(
          () => window.openPencilReactPhase1?.editor.state.pageColor
        )
      )
      .toMatchObject({
        r: expect.closeTo(21 / 255, 3),
        g: expect.closeTo(20 / 255, 3),
        b: expect.closeTo(19 / 255, 3),
        a: 1,
      })

    await page.reload()
    await expect(page.getByTestId("open-pencil-canvas")).toHaveAttribute(
      "data-ready",
      "true"
    )
    await chooseTheme(page, "Light")
    await expect
      .poll(() =>
        page.evaluate(
          () => window.openPencilReactPhase1?.editor.state.pageColor
        )
      )
      .toMatchObject({
        r: expect.closeTo(247 / 255, 3),
        g: expect.closeTo(244 / 255, 3),
        b: expect.closeTo(237 / 255, 3),
        a: 1,
      })
  })

  test("uses one themed surface for toolbar, inspector, menus, and sheets", async ({
    page,
  }) => {
    await waitForEditor(page)
    await createSelectedRectangle(page)
    await chooseTheme(page, "Dark")

    const toolbarBackground = await page
      .getByTestId("editor-toolbar")
      .evaluate((element) => getComputedStyle(element).backgroundColor)
    const inspectorBackground = await page
      .getByTestId("editor-inspector")
      .evaluate((element) => getComputedStyle(element).backgroundColor)

    expect(inspectorBackground).toBe(toolbarBackground)
    await expect(page.getByTestId("editor-inspector")).not.toHaveClass(
      /property-panel-light/
    )

    await page.getByLabel("Property panel menu").click()
    await page.getByRole("menuitem", { name: "Variables" }).click()
    await expect(page.getByRole("dialog")).toContainText("Variables")
    await expect(page.getByRole("dialog")).toHaveCSS("color-scheme", "dark")
  })

  test("supports keyboard theme access, portalled tooltips, and compact targets", async ({
    page,
  }) => {
    await waitForEditor(page)
    const trigger = page.getByTestId("theme-menu-trigger")
    await trigger.focus()
    await expect(page.getByRole("tooltip")).toHaveText("Theme: System")

    const triggerBox = await trigger.boundingBox()
    expect(triggerBox?.width).toBeGreaterThanOrEqual(24)
    expect(triggerBox?.height).toBeGreaterThanOrEqual(24)

    await trigger.press("Enter")
    await expect(
      page.getByRole("menuitemradio", { name: "System" })
    ).toHaveAttribute("aria-checked", "true")
    await expect(page.getByTestId("theme-menu")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("theme-menu")).toBeHidden()
  })

  test("matches the approved light and dark editor chrome", async ({
    page,
  }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await waitForEditor(page)
    await createSelectedRectangle(page)
    await expect(
      page
        .getByTestId("inspector-fill")
        .locator('[data-slot="accordion-trigger"]')
    ).toHaveAttribute("aria-expanded", "true")

    await page.getByTestId("theme-menu-trigger").click()
    await expect(page).toHaveScreenshot("editor-light-properties.png", {
      animations: "disabled",
      maxDiffPixelRatio: 0.01,
    })
    await page.keyboard.press("Escape")
    await page.getByLabel("Property panel menu").click()
    await page.getByRole("menuitem", { name: "Variables" }).click()
    await expect(page).toHaveScreenshot("editor-light-variables.png", {
      animations: "disabled",
      maxDiffPixelRatio: 0.01,
    })

    await page.getByRole("button", { name: "Close" }).click()
    await chooseTheme(page, "Dark")
    await page.getByTestId("theme-menu-trigger").click()
    await expect(page).toHaveScreenshot("editor-dark-properties.png", {
      animations: "disabled",
      maxDiffPixelRatio: 0.01,
    })
    await page.keyboard.press("Escape")
    await page.getByLabel("Property panel menu").click()
    await page.getByRole("menuitem", { name: "Variables" }).click()
    await expect(page).toHaveScreenshot("editor-dark-variables.png", {
      animations: "disabled",
      maxDiffPixelRatio: 0.01,
    })
  })
})
