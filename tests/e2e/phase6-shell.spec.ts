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
    .poll(async () => (await nodeSnapshot(page, name))?.selected)
    .toBe(true)
}

test.describe("React adapter Phase 6 editor shell", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("keeps the inspector hidden until an object is selected", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.openPencilReactPhase1?.editor.select([])
    })
    await expect(page.getByTestId("editor-inspector")).toHaveCount(0)

    await selectLayer(page, "Blue card")
    await expect(page.getByTestId("editor-inspector")).toBeVisible()
    await expect(page.getByText("Blue card")).toBeVisible()

    await page.evaluate(() => {
      window.openPencilReactPhase1?.editor.select([])
    })
    await expect(page.getByTestId("editor-inspector")).toHaveCount(0)
  })

  test("selected object header can toggle visibility", async ({ page }) => {
    await selectLayer(page, "Frame child")
    await page.getByLabel("Hide selection").click()
    await expect
      .poll(async () => (await nodeSnapshot(page, "Frame child"))?.visible)
      .toBe(false)

    await page.getByLabel("Show selection").click()
    await expect
      .poll(async () => (await nodeSnapshot(page, "Frame child"))?.visible)
      .toBe(true)
  })

  test("top toolbar exposes page export when nothing is selected", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.openPencilReactPhase1?.editor.select([])
    })

    await page.getByRole("button", { name: "Export" }).click()
    await expect(page.getByTestId("page-export-menu")).toContainText("Page 1")
  })
})
