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

async function selectLayer(page: Page, name: string) {
  await page.evaluate((nodeName) => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const node = editor.graph
      .getAllNodes()
      .find((candidate) => candidate.name === nodeName)
    if (!node) {
      throw new Error(`Node not found: ${nodeName}`)
    }

    editor.select([node.id])
    editor.requestRender()
  }, name)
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

async function visibleInputValues(page: Page) {
  return page
    .locator("input")
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value)
    )
}

async function createBlueCard(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const id = editor.createShape("RECTANGLE", 120, 120, 280, 180)
    editor.updateNode(id, {
      name: "Blue card",
      fills: [
        {
          type: "SOLID",
          color: { a: 1, b: 0.96, g: 0.42, r: 0.16 },
          opacity: 1,
          visible: true,
        },
      ],
    })
    editor.clearSelection()
    editor.requestRender()
    return id
  })
}

test.describe("React adapter Phase 9 variables", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
    await createBlueCard(page)
    await selectLayer(page, "Blue card")
  })

  test("creates variables and binds selected fill color and width", async ({
    page,
  }) => {
    await page.getByLabel("Property panel menu").click()
    await page.getByRole("menuitem", { name: "Variables" }).click()

    const variablesPanel = page.getByTestId("inspector-variables")
    await expect(variablesPanel).toBeVisible()

    await variablesPanel.getByRole("button", { name: "Collection" }).click()
    await variablesPanel.getByRole("button", { name: "Color" }).click()
    await variablesPanel.getByRole("button", { name: "Number" }).click()

    await expect
      .poll(async () => visibleInputValues(page))
      .toContain("New collection")
    await expect
      .poll(async () => visibleInputValues(page))
      .toContain("New color")
    await expect
      .poll(async () => visibleInputValues(page))
      .toContain("New number")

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
