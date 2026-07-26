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

async function createRectangle(page: Page, name: string) {
  return page.evaluate((nodeName) => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const id = editor.createShape("RECTANGLE", 120, 120, 160, 120)
    editor.updateNode(id, { name: nodeName })
    editor.clearSelection()
    editor.requestRender()
    return id
  }, name)
}

test.describe("React adapter Phase 6 editor shell", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("starts with an empty page and no selection", async ({ page }) => {
    await expect
      .poll(() =>
        page.evaluate(() => {
          const editor = window.openPencilReactPhase1?.editor
          if (!editor) {
            throw new Error("OpenPencil React test editor is not available")
          }

          const pageNode = editor.graph.getNode(editor.state.currentPageId)
          if (!pageNode) {
            throw new Error("Current page is missing")
          }

          return {
            childCount: pageNode.childIds.length,
            selectedCount: editor.state.selectedIds.size,
          }
        })
      )
      .toEqual({
        childCount: 0,
        selectedCount: 0,
      })
  })

  test("keeps the inspector hidden until an object is selected", async ({
    page,
  }) => {
    await createRectangle(page, "Blue card")
    await page.evaluate(() => {
      window.openPencilReactPhase1?.editor.select([])
    })
    await expect(page.getByTestId("editor-inspector")).toHaveCount(0)

    await selectLayer(page, "Blue card")
    await expect(page.getByTestId("editor-inspector")).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Edit file name" })
    ).toBeVisible()

    await page.evaluate(() => {
      window.openPencilReactPhase1?.editor.select([])
    })
    await expect(page.getByTestId("editor-inspector")).toHaveCount(0)
  })

  test("selected object header can toggle visibility", async ({ page }) => {
    await createRectangle(page, "Frame child")
    await selectLayer(page, "Frame child")
    await page.getByLabel("Property panel menu").click()
    await page.getByRole("menuitem", { name: "Hide selection" }).click()
    await expect
      .poll(async () => (await nodeSnapshot(page, "Frame child"))?.visible)
      .toBe(false)

    await page.getByLabel("Property panel menu").click()
    await page.getByRole("menuitem", { name: "Show selection" }).click()
    await expect
      .poll(async () => (await nodeSnapshot(page, "Frame child"))?.visible)
      .toBe(true)
  })

  test("sizes the inspector to content and separates overflowing properties", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 341, height: 924 })
    await createRectangle(page, "Overflow card")
    await selectLayer(page, "Overflow card")

    const inspector = page.getByTestId("editor-inspector")
    const initialBox = await inspector.boundingBox()
    expect(initialBox).not.toBeNull()
    expect(initialBox!.height).toBeLessThan(700)

    for (const section of ["Transform", "Fill", "Stroke", "Export"]) {
      const trigger = page
        .getByTestId(`inspector-${section.toLowerCase()}`)
        .locator('[data-slot="accordion-trigger"]')
      if ((await trigger.getAttribute("aria-expanded")) !== "true") {
        await trigger.click()
      }
    }

    const actionDock = page.getByRole("toolbar", {
      name: "Selection actions",
    })
    const propertiesScroll = page.getByTestId("inspector-properties-scroll")
    const exportSection = page.getByTestId("inspector-export")

    await expect
      .poll(() =>
        propertiesScroll.evaluate(
          (element) => element.scrollHeight > element.clientHeight
        )
      )
      .toBe(true)
    await exportSection.scrollIntoViewIfNeeded()

    await expect(actionDock).toBeVisible()
    await expect(exportSection).toBeInViewport()
    await expect
      .poll(() => propertiesScroll.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0)

    const [dockBox, exportBox] = await Promise.all([
      actionDock.boundingBox(),
      exportSection.boundingBox(),
    ])
    expect(dockBox).not.toBeNull()
    expect(exportBox).not.toBeNull()
    expect(exportBox!.y + exportBox!.height).toBeLessThanOrEqual(dockBox!.y)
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
