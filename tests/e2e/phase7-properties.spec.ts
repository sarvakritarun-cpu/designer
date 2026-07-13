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
  const field = page
    .getByTestId("editor-inspector")
    .getByLabel(label, { exact: true })
  await field.click()
  await field.fill(value)
  await field.press("Enter")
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
      cornerRadius: 22,
      fills: [
        {
          type: "SOLID",
          color: { a: 1, b: 0.96, g: 0.42, r: 0.16 },
          opacity: 1,
          visible: true,
        },
      ],
      strokes: [
        {
          align: "INSIDE",
          color: { a: 1, b: 0.42, g: 0.18, r: 0.08 },
          opacity: 1,
          visible: true,
          weight: 3,
        },
      ],
    })
    editor.clearSelection()
    editor.requestRender()
    return id
  })
}

test.describe("React adapter Phase 7 property panel", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("inspector edits selected node geometry and appearance", async ({
    page,
  }) => {
    await createBlueCard(page)
    await selectLayer(page, "Blue card")
    await expect(page.getByTestId("editor-inspector")).toBeVisible()

    await fillInspectorNumber(page, "X", "144")
    await fillInspectorNumber(page, "W", "320")
    await page
      .getByTestId("inspector-appearance")
      .getByRole("button", { name: /Style/ })
      .click()
    await fillInspectorNumber(page, "R", "28")
    await page
      .getByTestId("inspector-stroke")
      .getByRole("button", { name: /Stroke/ })
      .click()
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

    await page
      .getByTestId("inspector-typography")
      .getByRole("button", { name: /Typography/ })
      .click()
    await fillInspectorNumber(page, "Size", "36")
    await page
      .getByTestId("inspector-typography")
      .getByRole("button", { name: "B", exact: true })
      .click()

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
    await expect
      .poll(() =>
        page.evaluate(() => {
          const editor = window.openPencilReactPhase1?.editor
          const node = editor?.graph
            .getAllNodes()
            .find((candidate) => candidate.name === "Headline")
          return node && editor?.renderer
            ? editor.renderer.measureTextNode(node) !== null
            : false
        })
      )
      .toBe(true)
  })

  test("inspector supports editable document title and shadcn item section rows", async ({
    page,
  }) => {
    await createBlueCard(page)
    await selectLayer(page, "Blue card")

    const titleButton = page.getByRole("button", { name: "Edit file name" })
    await expect(titleButton).toBeVisible()

    await titleButton.click()
    await page.getByLabel("File name").fill("Roop Branding")
    await page.getByLabel("File name").press("Enter")
    await expect(titleButton).toContainText("Roop Branding")

    await titleButton.click()
    await page.getByLabel("File name").fill("Temporary")
    await page.getByLabel("File name").press("Escape")
    await expect(titleButton).toContainText("Roop Branding")

    await titleButton.click()
    await page.getByLabel("File name").fill("   ")
    await page.getByLabel("File name").press("Enter")
    await expect(titleButton).toContainText("Roop Branding")

    await expect(
      page.getByTestId("inspector-transform").locator('[data-slot="item"]')
    ).toBeVisible()
  })
})
