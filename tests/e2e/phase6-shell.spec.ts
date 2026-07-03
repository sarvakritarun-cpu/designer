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

async function nodeSnapshot(page: Page, name: string) {
  return page.evaluate((nodeName) => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const node = editor.graph
      .getAllNodes()
      .find((candidate) => candidate.name === nodeName)

    return node
      ? {
          id: node.id,
          locked: node.locked,
          parentId: node.parentId,
          selected: editor.state.selectedIds.has(node.id),
          visible: node.visible,
        }
      : null
  }, name)
}

test.describe("React adapter Phase 6 editor shell", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("sidebar renders pages and layers and selects layers", async ({
    page,
  }) => {
    await expect(page.getByText("Pages")).toBeVisible()
    await expect(page.getByText("Layers")).toBeVisible()
    await page.getByText("Blue card").click()

    await expect
      .poll(async () => (await nodeSnapshot(page, "Blue card"))?.selected)
      .toBe(true)
  })

  test("layer tree expands nested frames and toggles node state", async ({
    page,
  }) => {
    await page.getByLabel("Toggle Nested frame").click()
    await expect(page.getByText("Frame child")).toBeVisible()

    await page.getByLabel("Hide Frame child").click()
    await expect
      .poll(async () => (await nodeSnapshot(page, "Frame child"))?.visible)
      .toBe(false)

    await page.getByLabel("Lock Frame child").click()
    await expect
      .poll(async () => (await nodeSnapshot(page, "Frame child"))?.locked)
      .toBe(true)
  })

  test("page list can add and switch pages", async ({ page }) => {
    await page.getByRole("button", { name: "Add page" }).click()
    await expect(page.getByText("Page 2")).toBeVisible()
    await page.getByText("Page 2").click()

    await expect
      .poll(() =>
        page.evaluate(
          () => window.openPencilReactPhase1?.editor.state.currentPageId
        )
      )
      .not.toBe(
        await page.evaluate(
          () => window.openPencilReactPhase1?.editor.graph.getPages()[0].id
        )
      )
  })
})
