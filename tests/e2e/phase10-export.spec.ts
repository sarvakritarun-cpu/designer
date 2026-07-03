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

test.describe("React adapter Phase 10 export settings", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("configures export settings for the selected node", async ({ page }) => {
    await selectLayer(page, "Blue card")

    const exportPanel = page.locator("section").filter({ hasText: "Export" })
    await expect(exportPanel).toContainText("Blue card")

    await exportPanel.getByRole("button", { name: "Add" }).click()
    await expect
      .poll(async () => (await selectedExportSettings(page))[0])
      .toEqual({ format: "png", scale: 1 })

    await exportPanel.locator("select").selectOption("svg")
    await expect
      .poll(async () => (await selectedExportSettings(page))[0]?.format)
      .toBe("svg")

    await exportPanel.locator('input[type="number"]').fill("2")
    await page.keyboard.press("Tab")
    await expect
      .poll(async () => (await selectedExportSettings(page))[0]?.scale)
      .toBe(2)

    await expect
      .poll(async () => selectedExportPluginData(page))
      .toBe(JSON.stringify([{ format: "svg", scale: 2 }]))
  })

  test("uses the current page as the target when nothing is selected", async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.openPencilReactPhase1?.editor.select([])
    })

    const exportPanel = page.locator("section").filter({ hasText: "Export" })
    await expect(exportPanel).toContainText("Current page")

    await exportPanel.getByRole("button", { name: "Add" }).click()
    await expect
      .poll(async () => (await currentPageExportSettings(page))[0])
      .toEqual({ format: "png", scale: 1 })
  })
})
