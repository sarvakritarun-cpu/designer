import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

interface FillSnapshot {
  gradientStops?: Array<{ position: number }>
  type: string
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

async function selectedFontFamily(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    const id = editor ? [...editor.state.selectedIds][0] : null
    const node = id ? editor?.getNode(id) : null
    return node?.fontFamily
  })
}

async function selectedFirstFill(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    const id = editor ? [...editor.state.selectedIds][0] : null
    const node = id ? editor?.getNode(id) : null
    return node?.fills[0] as FillSnapshot | undefined
  })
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

async function createHeadlineText(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const id = editor.createShape("TEXT", 180, 180, 360, 84)
    editor.updateNode(id, {
      fontFamily: "Inter",
      fontSize: 32,
      fontWeight: 700,
      name: "Headline text",
      text: "Headline text",
    })
    editor.clearSelection()
    editor.requestRender()
    return id
  })
}

test.describe("React adapter Phase 11 pickers", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("selects a font family from the typography font picker", async ({
    page,
  }) => {
    await createHeadlineText(page)
    await selectLayer(page, "Headline text")

    const typographyPanel = page.getByTestId("inspector-typography")
    await expect(
      typographyPanel.locator('[data-slot="accordion-trigger"]')
    ).toHaveAttribute("aria-expanded", "true")
    await typographyPanel.evaluate(async (element) => {
      await Promise.all(
        element
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished.catch(() => undefined))
      )
    })
    const fillYBefore = await page
      .getByTestId("inspector-fill")
      .evaluate((element) => element.getBoundingClientRect().y)
    await typographyPanel.getByRole("button", { name: /Inter/ }).click()
    const fontPopover = page.getByRole("dialog")
    await fontPopover.getByPlaceholder("Search fonts").fill("mono")
    const fillYAfter = await page
      .getByTestId("inspector-fill")
      .evaluate((element) => element.getBoundingClientRect().y)
    expect(fillYAfter).toBe(fillYBefore)
    await fontPopover.getByRole("button", { name: "JetBrains Mono" }).click()

    await expect
      .poll(async () => selectedFontFamily(page))
      .toBe("JetBrains Mono")
  })

  test("converts a fill to gradient and adds a stop", async ({ page }) => {
    await createBlueCard(page)
    await selectLayer(page, "Blue card")

    const fillPanel = page.getByTestId("inspector-fill")
    await expect(
      fillPanel.locator('[data-slot="accordion-trigger"]')
    ).toHaveAttribute("aria-expanded", "true")
    await fillPanel.getByRole("combobox", { name: "Fill 1 type" }).click()
    await page.getByRole("option", { name: "Linear", exact: true }).click()
    await fillPanel.getByRole("button", { name: "Edit Linear fill" }).click()
    await page
      .getByRole("dialog", { name: "Gradient editor" })
      .getByRole("button", { name: "Add gradient stop" })
      .click()

    await expect
      .poll(async () => {
        const fill = await selectedFirstFill(page)
        return {
          stops: fill?.gradientStops?.length,
          type: fill?.type,
        }
      })
      .toEqual({ stops: 3, type: "GRADIENT_LINEAR" })
  })
})
