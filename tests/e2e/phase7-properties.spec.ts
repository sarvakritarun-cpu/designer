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
          cornerRadius: node.cornerRadius,
          fillColor: node.fills[0]?.color,
          fontSize: node.fontSize,
          opacity: node.opacity,
          strokeWeight: node.strokes[0]?.weight,
          width: node.width,
          x: node.x,
        }
      : null
  }, name)
}

async function fillInspectorNumber(page: Page, label: string, value: string) {
  await page.getByLabel(label).click()
  await page.getByLabel(label).fill(value)
  await page.getByLabel(label).press("Enter")
}

test.describe("React adapter Phase 7 property panel", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("inspector edits selected node geometry and appearance", async ({
    page,
  }) => {
    await selectLayer(page, "Blue card")
    await expect(page.getByText("Inspector")).toBeVisible()

    await fillInspectorNumber(page, "X", "144")
    await fillInspectorNumber(page, "W", "320")
    await fillInspectorNumber(page, "R", "28")
    await fillInspectorNumber(page, "Weight", "6")

    await expect
      .poll(async () => await nodeSnapshot(page, "Blue card"))
      .toMatchObject({
        cornerRadius: 28,
        opacity: 1,
        strokeWeight: 6,
        width: 320,
        x: 144,
      })
  })

  test("inspector exposes typography controls for text selection", async ({
    page,
  }) => {
    await page.evaluate(() => {
      const editor = window.openPencilReactPhase1?.editor
      if (!editor) {
        throw new Error("OpenPencil React test editor is not available")
      }

      const id = editor.createShape("TEXT", 180, 180, 200, 60)
      editor.updateNode(id, { name: "Headline", text: "Headline" })
      editor.select([id])
      editor.requestRender()
    })

    await expect(page.getByText("Typography")).toBeVisible()
    await fillInspectorNumber(page, "Size", "36")
    await page.getByRole("button", { name: "B" }).click()

    await expect
      .poll(async () => await nodeSnapshot(page, "Headline"))
      .toMatchObject({ fontSize: 36 })
    await expect
      .poll(() =>
        page.evaluate(() => {
          const editor = window.openPencilReactPhase1?.editor
          const node = editor?.graph
            .getAllNodes()
            .find((candidate) => candidate.name === "Headline")
          return node?.fontWeight
        })
      )
      .toBe(700)
  })
})
