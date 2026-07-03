import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

interface FillSnapshot {
  gradientStops?: Array<{ position: number }>
  type: string
}

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

async function waitForEditor(page: Page) {
  await page.goto("/?test")
  await expect(page.getByTestId("open-pencil-canvas")).toHaveAttribute(
    "data-ready",
    "true"
  )
  await page.waitForFunction(() =>
    Boolean(window.openPencilReactPhase1?.editor)
  )
}

async function selectLayer(page: Page, name: string) {
  await page.getByText(name).click()
  await expect
    .poll(() =>
      page.evaluate((nodeName) => {
        const editor = window.openPencilReactPhase1?.editor
        const node = editor?.graph
          .getAllNodes()
          .find((candidate) => candidate.name === nodeName)
        return node ? editor?.state.selectedIds.has(node.id) : false
      }, name)
    )
    .toBe(true)
}

async function selectedFontFamily(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    const id = editor ? [...editor.state.selectedIds][0] : null
    const node = id ? editor?.getNode(id) : null
    return node?.fontFamily
  })
}

async function selectedFirstFill(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    const id = editor ? [...editor.state.selectedIds][0] : null
    const node = id ? editor?.getNode(id) : null
    return node?.fills[0] as FillSnapshot | undefined
  })
}

test.describe("React adapter Phase 11 pickers", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("selects a font family from the typography font picker", async ({
    page,
  }) => {
    await selectLayer(page, "Headline text")

    const typographyPanel = page
      .locator("section")
      .filter({ hasText: "Typography" })
    await typographyPanel.getByRole("button", { name: /Inter/ }).click()
    await typographyPanel.getByPlaceholder("Search fonts").fill("mono")
    await typographyPanel
      .getByRole("button", { name: "JetBrains Mono" })
      .click()

    await expect
      .poll(async () => selectedFontFamily(page))
      .toBe("JetBrains Mono")
  })

  test("converts a fill to gradient and adds a stop", async ({ page }) => {
    await selectLayer(page, "Blue card")

    const fillPanel = page.locator("section").filter({ hasText: "Fill" })
    await fillPanel.getByRole("button", { name: "Gradient" }).click()
    await fillPanel.getByRole("button", { name: "Stop" }).click()

    await expect
      .poll(async () => {
        const fill = await selectedFirstFill(page)
        return {
          stops: fill?.gradientStops?.length,
          type: fill?.type,
        }
      })
      .toEqual({ stops: 3, type: "GRADIENT_LINEAR" })
  })
})
