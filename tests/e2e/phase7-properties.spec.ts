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

test.describe("React adapter Phase 7 property panel", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("inspector edits selected node geometry and appearance", async ({
    page,
  }) => {
    await selectLayer(page, "Blue card")
    await expect(page.getByText("Inspector")).toBeVisible()

    await page.getByLabel("X").fill("144")
    await page.getByLabel("X").press("Enter")
    await page.getByLabel("W").fill("320")
    await page.getByLabel("W").press("Enter")
    await page.getByLabel("R").fill("28")
    await page.getByLabel("R").press("Enter")
    await page.getByLabel("Weight").fill("6")
    await page.getByLabel("Weight").press("Enter")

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
    await page.getByLabel("Size").fill("36")
    await page.getByLabel("Size").press("Enter")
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
