import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

interface ExportSettingSnapshot {
  format: string
  scale: number
}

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

async function selectedExportSettings(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    const id = editor ? [...editor.state.selectedIds][0] : null
    const node = id ? editor?.getNode(id) : null
    return (
      (node as unknown as { exportSettings?: ExportSettingSnapshot[] } | null)
        ?.exportSettings ?? []
    )
  })
}

async function currentPageExportSettings(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    const pageNode = editor ? editor.getNode(editor.state.currentPageId) : null
    return (
      (
        pageNode as unknown as {
          exportSettings?: ExportSettingSnapshot[]
        } | null
      )?.exportSettings ?? []
    )
  })
}

async function selectedExportPluginData(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    const id = editor ? [...editor.state.selectedIds][0] : null
    const node = id ? editor?.getNode(id) : null
    return node?.pluginData.find(
      (entry) =>
        entry.pluginId === "open-pencil" && entry.key === "exportSettings"
    )?.value
  })
}

async function createBlueCard(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const id = editor.createShape("RECTANGLE", 120, 120, 280, 180)
    editor.updateNode(id, { name: "Blue card" })
    editor.clearSelection()
    editor.requestRender()
    return id
  })
}

test.describe("React adapter Phase 10 export settings", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("configures export settings for the selected node", async ({ page }) => {
    await createBlueCard(page)
    await selectLayer(page, "Blue card")

    const exportPanel = page.getByTestId("inspector-export")
    await exportPanel.getByRole("button", { name: /Export/ }).click()
    await expect(exportPanel).toContainText("Blue card")

    await exportPanel.getByRole("button", { name: "Add" }).click()
    await expect
      .poll(async () => (await selectedExportSettings(page))[0])
      .toEqual({ format: "png", scale: 1 })

    await exportPanel.getByLabel("Export format").click()
    await page.getByRole("option", { name: "webp" }).click()
    await expect
      .poll(async () => (await selectedExportSettings(page))[0]?.format)
      .toBe("webp")

    await exportPanel.getByLabel("Export scale").fill("2")
    await page.keyboard.press("Tab")
    await expect
      .poll(async () => (await selectedExportSettings(page))[0]?.scale)
      .toBe(2)

    await expect
      .poll(async () => selectedExportPluginData(page))
      .toBe(JSON.stringify([{ format: "webp", scale: 2 }]))
  })

  test("downloads each selected frame as a separate PNG", async ({ page }) => {
    await page.evaluate(() => {
      const editor = window.openPencilReactPhase1?.editor
      if (!editor) {
        throw new Error("OpenPencil React test editor is not available")
      }

      const names = ["Homepage", "Product", "Cart", "Checkout", "Success"]
      const frameIds = names.map((name, index) => {
        const id = editor.createShape("FRAME", 80 + index * 140, 100, 120, 90)
        editor.updateNode(id, { name })
        return id
      })
      editor.select(frameIds)
      editor.requestRender()
    })

    const exportPanel = page.getByTestId("inspector-export")
    await exportPanel.getByRole("button", { name: /Export/ }).click()
    await expect(exportPanel).toContainText("5 layers")
    await exportPanel.getByRole("button", { name: "Add" }).click()

    const downloadedNames: string[] = []
    page.on("download", (download) => {
      downloadedNames.push(download.suggestedFilename())
    })

    await exportPanel
      .getByRole("button", { name: "Export 5 layers", exact: true })
      .click()
    await expect
      .poll(() => downloadedNames)
      .toEqual([
        "Homepage.png",
        "Product.png",
        "Cart.png",
        "Checkout.png",
        "Success.png",
      ])
  })

  test("uses the current page as the target when nothing is selected", async ({
    page,
  }) => {
    await createBlueCard(page)
    await page.evaluate(() => {
      window.openPencilReactPhase1?.editor.select([])
    })

    await expect(page.getByTestId("editor-inspector")).toHaveCount(0)
    await page.getByRole("button", { name: "Export" }).click()

    const exportPanel = page.getByTestId("page-export-menu")
    await expect(exportPanel).toContainText("Page 1")

    await exportPanel.getByRole("button", { name: "Add" }).click()
    await expect
      .poll(async () => (await currentPageExportSettings(page))[0])
      .toEqual({ format: "png", scale: 1 })

    const downloadPromise = page.waitForEvent("download")
    await exportPanel
      .getByRole("button", { name: "Export Page 1", exact: true })
      .click()
    const download = await downloadPromise

    expect(download.suggestedFilename()).toBe("Page 1.png")
    await expect(download.failure()).resolves.toBeNull()
  })
})
