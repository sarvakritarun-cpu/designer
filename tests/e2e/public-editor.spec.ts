import { expect, test } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

test.describe("editor without an account", () => {
  test("opens from the landing page with no account or AI controls", async ({
    page,
  }) => {
    await page.goto("/")
    await page.getByRole("link", { name: "Start designing" }).first().click()
    await expect(page).toHaveURL(/\/design$/)
    await expect(page.getByTestId("open-pencil-canvas")).toHaveAttribute(
      "data-ready",
      "true",
      { timeout: 20_000 }
    )
    await expect(page.getByTestId("editor-toolbar")).toBeVisible()
    await expect(page.getByTestId("account-menu-trigger")).toHaveCount(0)
  })

  test("draws a shape and keeps it after a reload", async ({ page }) => {
    const calls: string[] = []
    page.on("request", (request) => {
      const { pathname } = new URL(request.url())
      if (/^\/(api|agent-bridge|mcp)/.test(pathname)) calls.push(pathname)
    })

    const openEditor = async () => {
      await page.goto("/design?test")
      await expect(page.getByTestId("open-pencil-canvas")).toHaveAttribute(
        "data-ready",
        "true",
        { timeout: 20_000 }
      )
      await page.waitForFunction(() => window.openPencilReactPhase1?.editor)
    }
    const rectangles = () =>
      page.evaluate(
        () =>
          [...window.openPencilReactPhase1!.editor.graph.getAllNodes()].filter(
            (node) => node.type === "RECTANGLE"
          ).length
      )

    await openEditor()
    await page.getByRole("button", { name: "Rectangle" }).click()
    await page.mouse.move(600, 300)
    await page.mouse.down()
    await page.mouse.move(800, 420, { steps: 5 })
    await page.mouse.up()
    await expect.poll(rectangles).toBe(1)

    await page.waitForTimeout(3_000)
    await openEditor()
    await expect.poll(rectangles).toBe(1)
    expect(calls).toEqual([])
  })

  for (const path of ["/sign-in", "/sign-up", "/admin", "/design/anything"]) {
    test(`sends ${path} to the editor`, async ({ page }) => {
      await page.goto(path)
      await expect(page).toHaveURL(/\/design$/)
    })
  }
})
