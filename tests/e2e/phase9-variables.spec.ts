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

async function selectedNodeBindings(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    const id = editor ? [...editor.state.selectedIds][0] : null
    const node = id ? editor?.getNode(id) : null
    return node?.boundVariables ?? {}
  })
}

test.describe("React adapter Phase 9 variables", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
    await selectLayer(page, "Blue card")
  })

  test("creates variables and binds selected fill color and width", async ({
    page,
  }) => {
    await expect(page.getByText("Variables")).toBeVisible()

    await page.getByRole("button", { name: "Collection" }).click()
    await page.getByRole("button", { name: "Color" }).click()
    await page.getByRole("button", { name: "Number" }).click()

    await expect(page.getByDisplayValue("New collection")).toBeVisible()
    await expect(page.getByDisplayValue("New color")).toBeVisible()
    await expect(page.getByDisplayValue("New number")).toBeVisible()

    await page.getByRole("button", { name: "Create" }).first().click()
    await expect
      .poll(async () => (await selectedNodeBindings(page))["fills/0/color"])
      .toBeTruthy()

    await page.getByRole("button", { name: "Create" }).nth(1).click()
    await expect
      .poll(async () => (await selectedNodeBindings(page)).width)
      .toBeTruthy()

    await page.getByRole("button", { name: "Unbind" }).nth(1).click()
    await expect
      .poll(async () => (await selectedNodeBindings(page)).width)
      .toBeUndefined()
  })
})
