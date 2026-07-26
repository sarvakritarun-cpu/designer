import { createEditor, type Editor } from "@open-pencil/core/editor"
import { describe, expect, it, vi } from "vitest"

import {
  handleAgentBatchUpdate,
  handleAgentCoreTool,
  handleAgentCreateNode,
  handleAgentDeleteNode,
  handleAgentImportSvgFromAsset,
  handleAgentMutationRequest,
  handleAgentRenderDesign,
  handleAgentSetNodeProps,
  handleAgentSetImageFillFromAsset,
  handleAgentUndoAction,
  resolveAgentExportPageId,
} from "./modify"
import { sanitizeUnsupportedAgentFonts } from "./fonts"
import { describeAgentScene } from "./read"

function createFixtureEditor() {
  const editor = createEditor()
  const rectId = editor.createShape("RECTANGLE", 10, 20, 100, 80)
  const textId = editor.createShape("TEXT", 16, 24, 160, 40)

  editor.updateNode(rectId, {
    name: "Card",
    opacity: 1,
  })
  editor.updateNode(textId, {
    fontFamily: "Inter",
    text: "Hello",
    textAlignHorizontal: "LEFT",
    textAlignVertical: "TOP",
    fontSize: 16,
    fontWeight: 500,
  })

  return { editor, rectId, textId }
}

describe("agent mutation handlers", () => {
  it("sanitizes unsupported text fonts to bundled Inter faces", () => {
    const { editor, textId } = createFixtureEditor()
    editor.updateNode(textId, {
      fontFamily: "Noto Naskh Arabic",
      fontWeight: 900,
      italic: true,
      styleRuns: [
        {
          length: 5,
          start: 0,
          style: {
            fontFamily: "Playfair Display",
            fontWeight: 300,
            italic: true,
          },
        },
      ],
    })

    expect(sanitizeUnsupportedAgentFonts(editor.graph)).toBe(1)
    expect(editor.graph.getNode(textId)).toMatchObject({
      fontFamily: "Inter",
      fontWeight: 400,
      italic: false,
      styleRuns: [
        {
          style: {
            fontFamily: "Inter",
            fontWeight: 400,
            italic: false,
          },
        },
      ],
    })
  })

  it("rejects an invalid asset ID before fetching or mutating", async () => {
    const editor = createEditor()
    const fetchSpy = vi.spyOn(globalThis, "fetch")

    const response = await handleAgentSetImageFillFromAsset(editor, {
      id: "req_asset_fill",
      method: "agent.set_image_fill_from_asset",
      params: { asset_id: "asset-nope", id: "node-1" },
    })

    expect(response.ok).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  it("loads a normalized same-origin asset and applies it as one undoable mutation", async () => {
    const editor = createEditor()
    const rectId = editor.createShape("RECTANGLE", 0, 0, 120, 120)
    const webp = Buffer.from(
      "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",
      "base64"
    )
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(webp, {
          headers: {
            "content-length": String(webp.byteLength),
            "content-type": "image/webp",
          },
        })
    )

    const response = await handleAgentSetImageFillFromAsset(editor, {
      id: "req_asset_fill_success",
      method: "agent.set_image_fill_from_asset",
      params: {
        asset_id: "ast_123e4567-e89b-42d3-a456-426614174000",
        id: rectId,
        scale_mode: "FILL",
      },
    })

    expect(response).toMatchObject({
      id: "req_asset_fill_success",
      ok: true,
      result: {
        mutates: true,
        success: true,
        toolName: "set_image_fill_from_asset",
      },
    })
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/assets/ast_123e4567-e89b-42d3-a456-426614174000/content",
      expect.objectContaining({ credentials: "same-origin", redirect: "error" })
    )
    expect(editor.graph.getNode(rectId)?.fills).toEqual([
      expect.objectContaining({ type: "IMAGE" }),
    ])
    const sceneVersionAfterFirstApply = editor.state.sceneVersion
    const duplicate = await handleAgentSetImageFillFromAsset(editor, {
      id: "req_asset_fill_duplicate",
      method: "agent.set_image_fill_from_asset",
      params: {
        asset_id: "ast_123e4567-e89b-42d3-a456-426614174000",
        id: rectId,
        scale_mode: "FILL",
      },
    })
    expect(duplicate).toMatchObject({
      ok: true,
      result: { mutates: false, noOp: true, success: true },
    })
    expect(editor.state.sceneVersion).toBe(sceneVersionAfterFirstApply)
    fetchSpy.mockRestore()
  })

  it("loads a private canonical vector and imports editable paths in one mutation", async () => {
    const editor = createEditor()
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50" viewBox="0 0 100 50"><path d="M0 0L100 0L50 50Z" fill="#112233" fill-rule="nonzero" stroke="none" stroke-width="1" stroke-linecap="butt" stroke-linejoin="miter"/></svg>'
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(svg, {
          headers: {
            "content-length": String(new TextEncoder().encode(svg).byteLength),
            "content-type": "image/svg+xml",
          },
        })
    )

    const response = await handleAgentImportSvgFromAsset(editor, {
      id: "req_vector_import",
      method: "agent.import_svg_from_asset",
      params: {
        asset_id: "ast_123e4567-e89b-42d3-a456-426614174000",
        name: "Generated bird",
        target_width: 400,
        x: 24,
        y: 32,
      },
    })

    expect(response).toMatchObject({
      id: "req_vector_import",
      ok: true,
      result: {
        mutates: true,
        success: true,
        toolName: "import_svg",
      },
    })
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/assets/ast_123e4567-e89b-42d3-a456-426614174000/content",
      expect.objectContaining({ credentials: "same-origin", redirect: "error" })
    )
    const frame = [...editor.graph.getAllNodes()].find(
      (node) => node.name === "Generated bird"
    )
    expect(frame).toMatchObject({ height: 200, width: 400, x: 24, y: 32 })
    const vectors = frame
      ? editor.graph
          .getChildren(frame.id)
          .filter((node) => node.type === "VECTOR")
      : []
    expect(vectors).toHaveLength(1)
    expect(editor.undo.canUndo).toBe(true)
    fetchSpy.mockRestore()
  })

  it("rejects non-canonical vector assets without mutating the canvas", async () => {
    const editor = createEditor()
    const beforeSceneVersion = editor.state.sceneVersion
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><script>alert(1)</script></svg>'
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(svg, { headers: { "content-type": "image/svg+xml" } })
      )

    const response = await handleAgentImportSvgFromAsset(editor, {
      id: "req_vector_reject",
      method: "agent.import_svg_from_asset",
      params: {
        asset_id: "ast_123e4567-e89b-42d3-a456-426614174000",
      },
    })

    expect(response).toMatchObject({ ok: false })
    expect(editor.state.sceneVersion).toBe(beforeSceneVersion)
    fetchSpy.mockRestore()
  })

  it("reports an empty vector response without mutating the canvas", async () => {
    const editor = createEditor()
    const beforeSceneVersion = editor.state.sceneVersion
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, {
        headers: { "content-type": "image/svg+xml" },
      })
    )

    const response = await handleAgentImportSvgFromAsset(editor, {
      id: "req_vector_empty",
      method: "agent.import_svg_from_asset",
      params: {
        asset_id: "ast_123e4567-e89b-42d3-a456-426614174000",
      },
    })

    expect(response).toMatchObject({
      error: { code: "INVALID_ASSET", message: "The vector asset is empty." },
      ok: false,
    })
    expect(editor.state.sceneVersion).toBe(beforeSceneVersion)
    fetchSpy.mockRestore()
  })

  it("renders a nested design tree and exposes it through describe_scene", () => {
    const editor = createEditor()
    const zoomToSelection = vi.spyOn(editor, "zoomToSelection")
    const existingId = editor.createShape("RECTANGLE", 0, 0, 80, 60)
    editor.select([existingId])
    editor.undo.clear()
    const beforeSceneVersion = editor.state.sceneVersion

    const response = handleAgentRenderDesign(editor, {
      id: "req_render_design",
      method: "agent.render_design",
      params: {
        root: {
          children: [
            {
              props: {
                fontSize: 24,
                name: "Generated title",
                text: "Phase 7",
              },
              type: "TEXT",
              width: 220,
              x: 24,
              y: 20,
            },
            {
              height: 80,
              props: {
                cornerRadius: 10,
                name: "Card fill",
                opacity: 0.8,
              },
              type: "RECTANGLE",
              width: 160,
              x: 24,
              y: 72,
            },
            {
              children: [
                {
                  height: 44,
                  props: { name: "Badge star" },
                  type: "STAR",
                  width: 44,
                  x: 16,
                  y: 16,
                },
              ],
              height: 90,
              props: { name: "Badge group" },
              type: "GROUP",
              width: 120,
              x: 220,
              y: 72,
            },
            {
              children: [
                {
                  props: {
                    name: "Section label",
                    text: "Ready",
                  },
                  type: "TEXT",
                  x: 16,
                  y: 16,
                },
              ],
              height: 80,
              props: { name: "Footer section" },
              type: "SECTION",
              width: 320,
              x: 24,
              y: 176,
            },
          ],
          height: 280,
          props: { cornerRadius: 12, name: "Generated frame" },
          type: "FRAME",
          width: 400,
          x: 10,
          y: 12,
        },
      },
    })

    expect(response).toMatchObject({
      id: "req_render_design",
      ok: true,
      result: {
        canUndoAfter: true,
        canUndoBefore: false,
        createdNodeIds: [
          expect.any(String),
          expect.any(String),
          expect.any(String),
          expect.any(String),
          expect.any(String),
          expect.any(String),
          expect.any(String),
        ],
        nodeCount: 7,
        parentId: editor.state.currentPageId,
        rootNodeId: expect.any(String),
        sceneVersionBefore: beforeSceneVersion,
        selectedIds: [expect.any(String)],
        success: true,
      },
    })
    if (!response.ok) {
      throw new Error("expected render_design to succeed")
    }

    const result = response.result as {
      createdNodeIds: string[]
      rootNodeId: string
    }
    expect(result.createdNodeIds[0]).toBe(result.rootNodeId)
    expect([...editor.state.selectedIds]).toEqual([result.rootNodeId])
    expect(zoomToSelection).toHaveBeenCalledOnce()

    const [rootId, titleId, cardId, groupId, starId, sectionId, labelId] =
      result.createdNodeIds
    expect(editor.graph.getNode(rootId)).toMatchObject({
      cornerRadius: 12,
      height: 280,
      name: "Generated frame",
      parentId: editor.state.currentPageId,
      type: "FRAME",
      width: 400,
      x: 10,
      y: 12,
    })
    expect(editor.graph.getNode(rootId)?.childIds).toEqual([
      titleId,
      cardId,
      groupId,
      sectionId,
    ])
    expect(editor.graph.getNode(titleId)).toMatchObject({
      fontSize: 24,
      height: 40,
      name: "Generated title",
      parentId: rootId,
      text: "Phase 7",
      type: "TEXT",
      width: 220,
    })
    expect(editor.graph.getNode(cardId)).toMatchObject({
      cornerRadius: 10,
      height: 80,
      name: "Card fill",
      opacity: 0.8,
      parentId: rootId,
      type: "RECTANGLE",
      width: 160,
    })
    expect(editor.graph.getNode(groupId)?.childIds).toEqual([starId])
    expect(editor.graph.getNode(starId)).toMatchObject({
      height: 44,
      name: "Badge star",
      parentId: groupId,
      type: "STAR",
      width: 44,
    })
    expect(editor.graph.getNode(sectionId)?.childIds).toEqual([labelId])
    expect(editor.graph.getNode(labelId)).toMatchObject({
      height: 40,
      parentId: sectionId,
      text: "Ready",
      type: "TEXT",
      width: 160,
    })

    const scene = describeAgentScene(editor, { maxDepth: 4 })
    expect(scene.nodeCountsByType).toMatchObject({
      FRAME: 1,
      GROUP: 1,
      RECTANGLE: 2,
      SECTION: 1,
      STAR: 1,
      TEXT: 2,
    })
    expect(scene.selection.selectedIds).toEqual([rootId])
    expect(scene.totalNodesOnPage).toBe(8)

    const undoResponse = handleAgentUndoAction(editor, {
      id: "req_render_undo",
      method: "agent.undo_agent_action",
    })

    expect(undoResponse).toMatchObject({
      ok: true,
      result: { undoPerformed: true },
    })
    expect(editor.graph.getNode(rootId)).toBeUndefined()
    expect([...editor.state.selectedIds]).toEqual([existingId])

    editor.redoAction()
    expect(editor.graph.getNode(rootId)).toMatchObject({
      name: "Generated frame",
      type: "FRAME",
    })
    expect(editor.graph.getNode(labelId)).toMatchObject({
      parentId: sectionId,
      text: "Ready",
      type: "TEXT",
    })
    expect([...editor.state.selectedIds]).toEqual([rootId])
  })

  it("brings a generated design into the visible canvas viewport", () => {
    const viewport = { height: 600, width: 800 }
    const editor = createEditor({ getViewportSize: () => viewport })
    editor.state.panX = -20_000
    editor.state.panY = -20_000

    const response = handleAgentRenderDesign(editor, {
      id: "req_render_visible",
      method: "agent.render_design",
      params: {
        root: {
          height: 280,
          type: "FRAME",
          width: 400,
          x: 6_000,
          y: 4_000,
        },
      },
    })

    expect(response.ok).toBe(true)
    if (!response.ok) {
      throw new Error("expected render_design to succeed")
    }

    const { rootNodeId } = response.result as { rootNodeId: string }
    const root = editor.graph.getNode(rootNodeId)
    expect(root).toBeTruthy()
    if (!root) {
      throw new Error("expected generated root node")
    }

    const screenLeft = root.x * editor.state.zoom + editor.state.panX
    const screenTop = root.y * editor.state.zoom + editor.state.panY
    const screenRight = screenLeft + root.width * editor.state.zoom
    const screenBottom = screenTop + root.height * editor.state.zoom

    expect(screenLeft).toBeGreaterThanOrEqual(0)
    expect(screenTop).toBeGreaterThanOrEqual(0)
    expect(screenRight).toBeLessThanOrEqual(viewport.width)
    expect(screenBottom).toBeLessThanOrEqual(viewport.height)
  })

  it("preserves a portrait preset while placing it after mixed-width frames", () => {
    const editor = createEditor()
    editor.createShape("FRAME", 40, 20, 1080, 1080)
    editor.createShape("FRAME", 1240, 40, 1280, 720)

    const response = handleAgentRenderDesign(editor, {
      id: "req_render_append_right",
      method: "agent.render_design",
      params: {
        placement: "append-right",
        root: {
          height: 1920,
          type: "FRAME",
          width: 1080,
          x: -500,
          y: -500,
        },
      },
    })

    expect(response.ok).toBe(true)
    if (!response.ok) throw new Error("expected render_design to succeed")
    const { rootNodeId } = response.result as { rootNodeId: string }
    expect(editor.graph.getNode(rootNodeId)).toMatchObject({
      height: 1920,
      width: 1080,
      x: 2640,
      y: 0,
    })
  })

  it("rejects a stale expected scene version before any mutation", async () => {
    const { editor, rectId } = createFixtureEditor()
    const currentVersion = editor.state.sceneVersion
    const response = await handleAgentMutationRequest(editor, {
      id: "req_stale_scene",
      method: "agent.set_node_props",
      params: {
        expectedSceneVersion: currentVersion - 1,
        ids: [rectId],
        props: { opacity: 0.25 },
      },
    })

    expect(response).toMatchObject({
      error: { code: "SCENE_VERSION_CONFLICT" },
      ok: false,
    })
    expect(editor.graph.getNode(rectId)?.opacity).toBe(1)
    expect(editor.state.sceneVersion).toBe(currentVersion)
  })

  it("rejects invalid render_design trees before mutating the scene", () => {
    const editor = createEditor()
    const rectId = editor.createShape("RECTANGLE", 0, 0, 100, 100)
    const frameId = editor.createShape("FRAME", 120, 0, 100, 100)
    editor.updateNode(frameId, { locked: true })
    editor.undo.clear()

    const makeChain = (depth: number): Record<string, unknown> => {
      let node: Record<string, unknown> = { type: "FRAME" }
      const root = node
      for (let index = 0; index < depth - 1; index++) {
        const child: Record<string, unknown> = { type: "FRAME" }
        node.children = [child]
        node = child
      }
      return root
    }

    const beforeScene = JSON.stringify(
      [...editor.graph.getAllNodes()].map((node) => ({
        id: node.id,
        childIds: node.childIds,
        locked: node.locked,
        parentId: node.parentId,
        type: node.type,
      }))
    )

    const invalidRequests = [
      {
        params: {},
        message: "render_design root and children must be objects.",
      },
      {
        params: { root: { type: "VECTOR" } },
        message:
          "render_design type must be one of FRAME, GROUP, SECTION, RECTANGLE, ELLIPSE, LINE, POLYGON, STAR, or TEXT.",
      },
      {
        params: { root: { type: "RECTANGLE", width: 0 } },
        message: "render_design width must be greater than 0.",
      },
      {
        params: {
          root: {
            children: [{ type: "TEXT" }],
            type: "RECTANGLE",
          },
        },
        message:
          "Node type RECTANGLE cannot contain children in render_design.",
      },
      {
        params: { root: { props: { text: "Nope" }, type: "RECTANGLE" } },
        message: "Property text is not allowed for node type RECTANGLE.",
      },
      {
        params: { root: { props: { width: 0 }, type: "FRAME" } },
        message: "render_design props.width must be greater than 0.",
      },
      {
        params: { root: makeChain(9) },
        message: "render_design supports a maximum depth of 8.",
      },
      {
        params: {
          root: {
            children: Array.from({ length: 200 }, () => ({
              type: "RECTANGLE",
            })),
            type: "FRAME",
          },
        },
        message: "render_design supports a maximum of 200 nodes.",
      },
      {
        params: { parentId: "missing", root: { type: "FRAME" } },
        code: "NODE_NOT_FOUND",
        message: "Parent node not found: missing",
      },
      {
        params: { parentId: rectId, root: { type: "TEXT" } },
        message: `Parent node ${rectId} cannot contain rendered nodes.`,
      },
      {
        params: { parentId: frameId, root: { type: "TEXT" } },
        code: "LOCKED_NODE",
        message: `Parent node is locked: ${frameId}`,
      },
    ]

    for (const [index, item] of invalidRequests.entries()) {
      const response = handleAgentRenderDesign(editor, {
        id: `req_render_invalid_${index}`,
        method: "agent.render_design",
        params: item.params,
      })

      expect(response).toEqual({
        error: {
          code: item.code ?? "INVALID_REQUEST",
          message: item.message,
        },
        id: `req_render_invalid_${index}`,
        ok: false,
      })
    }

    expect(
      JSON.stringify(
        [...editor.graph.getAllNodes()].map((node) => ({
          id: node.id,
          childIds: node.childIds,
          locked: node.locked,
          parentId: node.parentId,
          type: node.type,
        }))
      )
    ).toBe(beforeScene)
    expect(editor.undo.canUndo).toBe(false)
  })

  it("normalizes production visual props in render_design trees", () => {
    const editor = createEditor()

    const response = handleAgentRenderDesign(editor, {
      id: "req_render_visual_props",
      method: "agent.render_design",
      params: {
        root: {
          height: 120,
          props: {
            blendMode: "MULTIPLY",
            clipsContent: true,
            effects: [
              {
                type: "DROP_SHADOW",
              },
            ],
            fills: [
              {
                color: { b: 0.1, g: 0.2, r: 0.9 },
                type: "SOLID",
              },
            ],
            strokes: [
              {
                color: { b: 0, g: 0.8, r: 1 },
              },
            ],
          },
          type: "RECTANGLE",
          width: 160,
        },
      },
    })

    expect(response).toMatchObject({
      id: "req_render_visual_props",
      ok: true,
      result: {
        rootNodeId: expect.any(String),
        success: true,
      },
    })
    if (!response.ok) {
      throw new Error("expected render_design to succeed")
    }

    const { rootNodeId } = response.result as { rootNodeId: string }
    const node = editor.graph.getNode(rootNodeId)
    expect(node).toMatchObject({
      blendMode: "MULTIPLY",
      clipsContent: true,
      type: "RECTANGLE",
    })
    expect(node?.fills[0]).toMatchObject({
      opacity: 1,
      type: "SOLID",
      visible: true,
    })
    expect(node?.strokes[0]).toMatchObject({
      align: "INSIDE",
      opacity: 1,
      visible: true,
      weight: 1,
    })
    expect(node?.effects[0]).toMatchObject({
      offset: { x: 0, y: 4 },
      radius: 4,
      spread: 0,
      type: "DROP_SHADOW",
      visible: true,
    })
  })

  it("runs undoable creative core tools through the agent bridge", async () => {
    const editor = createEditor()
    const rectId = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    const beforeFills = structuredClone(editor.graph.getNode(rectId)?.fills)
    editor.undo.clear()

    const response = await handleAgentCoreTool(editor, {
      id: "req_core_set_fill",
      method: "agent.core_tool",
      params: {
        args: {
          color: "#ff0000",
          id: rectId,
        },
        toolName: "set_fill",
      },
    })

    expect(response).toMatchObject({
      id: "req_core_set_fill",
      ok: true,
      result: {
        canUndoAfter: true,
        canUndoBefore: false,
        mutates: true,
        success: true,
        toolName: "set_fill",
      },
    })
    expect(editor.graph.getNode(rectId)?.fills[0]).toMatchObject({
      color: { b: 0, g: 0, r: 1 },
      opacity: 1,
      type: "SOLID",
      visible: true,
    })

    const undoResponse = handleAgentUndoAction(editor, {
      id: "req_core_undo",
      method: "agent.undo_agent_action",
    })

    expect(undoResponse).toMatchObject({
      ok: true,
      result: { undoPerformed: true },
    })
    expect(editor.graph.getNode(rectId)?.fills).toEqual(beforeFills)

    editor.redoAction()
    expect(editor.graph.getNode(rectId)?.fills[0]).toMatchObject({
      color: { b: 0, g: 0, r: 1 },
      type: "SOLID",
      visible: true,
    })
  })

  it("resolves export nodes to their owning page after the editor changes pages", () => {
    const editor = createEditor()
    const generatedFrameId = editor.createShape("FRAME", 0, 0, 120, 120)
    const generatedPageId = editor.state.currentPageId
    const otherPage = editor.graph.addPage("Other page")
    editor.state.currentPageId = otherPage.id

    expect(
      resolveAgentExportPageId(editor, [generatedFrameId], otherPage.id)
    ).toBe(generatedPageId)
  })

  it("rejects invalid creative core tool calls before execution", async () => {
    const editor = createEditor()

    const response = await handleAgentCoreTool(editor, {
      id: "req_core_invalid",
      method: "agent.core_tool",
      params: {
        args: { id: "node_1" },
        toolName: "set_fill",
      },
    })

    expect(response).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message: "Invalid value for set_fill.color.",
      },
      id: "req_core_invalid",
      ok: false,
    })
  })

  it("reports only bundled supported fonts from the core font listing", async () => {
    const editor = createEditor()

    const response = await handleAgentCoreTool(editor, {
      id: "req_core_fonts",
      method: "agent.core_tool",
      params: {
        args: {},
        toolName: "list_available_fonts",
      },
    })

    expect(response).toMatchObject({
      id: "req_core_fonts",
      ok: true,
      result: {
        mutates: false,
        result: {
          count: 1,
          fonts: ["Inter"],
        },
        success: true,
        toolName: "list_available_fonts",
      },
    })
  })

  it("rejects unsupported core font mutations before changing text", async () => {
    const { editor, textId } = createFixtureEditor()
    const beforeNode = JSON.stringify(editor.graph.getNode(textId))

    const response = await handleAgentCoreTool(editor, {
      id: "req_core_font_reject",
      method: "agent.core_tool",
      params: {
        args: {
          family: "Playfair Display",
          id: textId,
        },
        toolName: "set_font",
      },
    })

    expect(response).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message: "Unsupported font family. Supported fonts: Inter.",
      },
      id: "req_core_font_reject",
      ok: false,
    })
    expect(JSON.stringify(editor.graph.getNode(textId))).toBe(beforeNode)
  })

  it("creates each supported node type on the current page and selects it", () => {
    const editor = createEditor()
    const zoomToSelection = vi.spyOn(editor, "zoomToSelection")
    const supportedTypes = [
      "FRAME",
      "RECTANGLE",
      "ELLIPSE",
      "LINE",
      "POLYGON",
      "STAR",
      "TEXT",
    ] as const

    editor.undo.clear()

    for (const type of supportedTypes) {
      const response = handleAgentCreateNode(editor, {
        id: `req_create_${type}`,
        method: "agent.create_node",
        params: { type, x: 12, y: 24 },
      })

      expect(response).toMatchObject({
        id: `req_create_${type}`,
        ok: true,
        result: {
          canUndoAfter: true,
          canUndoBefore: expect.any(Boolean),
          createdNodeId: expect.any(String),
          parentId: editor.state.currentPageId,
          success: true,
        },
      })

      if (!response.ok) {
        throw new Error("expected create_node to succeed")
      }

      const { createdNodeId } = response.result as { createdNodeId: string }
      const node = editor.graph.getNode(createdNodeId)
      expect(node).toMatchObject({
        parentId: editor.state.currentPageId,
        type,
        x: 12,
        y: 24,
        width: type === "TEXT" ? 160 : 100,
        height: type === "TEXT" ? 40 : 100,
      })
      expect([...editor.state.selectedIds]).toEqual([createdNodeId])
    }

    expect(zoomToSelection).toHaveBeenCalledTimes(supportedTypes.length)
  })

  it("creates a child text node with safe props and undoes the creation", () => {
    const editor = createEditor()
    const frameId = editor.createShape("FRAME", 0, 0, 320, 200)
    editor.select([frameId])
    editor.undo.clear()

    const response = handleAgentCreateNode(editor, {
      id: "req_create_text",
      method: "agent.create_node",
      params: {
        parentId: frameId,
        props: {
          fontFamily: "Inter",
          fontSize: 18,
          name: "Title",
          text: "Hello Phase 6",
        },
        type: "TEXT",
        x: 20,
        y: 16,
        width: 180,
      },
    })

    expect(response).toMatchObject({
      ok: true,
      result: {
        canUndoAfter: true,
        canUndoBefore: false,
        parentId: frameId,
        selectedIds: [expect.any(String)],
      },
    })
    if (!response.ok) {
      throw new Error("expected create_node to succeed")
    }

    const { createdNodeId } = response.result as { createdNodeId: string }
    expect(editor.graph.getNode(createdNodeId)).toMatchObject({
      fontSize: 18,
      name: "Title",
      parentId: frameId,
      text: "Hello Phase 6",
      type: "TEXT",
      width: 180,
      height: 40,
    })
    expect(editor.graph.getNode(frameId)?.childIds).toContain(createdNodeId)

    const undoResponse = handleAgentUndoAction(editor, {
      id: "req_create_undo",
      method: "agent.undo_agent_action",
    })

    expect(undoResponse).toMatchObject({
      ok: true,
      result: { undoPerformed: true },
    })
    expect(editor.graph.getNode(createdNodeId)).toBeUndefined()
    expect([...editor.state.selectedIds]).toEqual([frameId])
  })

  it("rejects invalid create_node requests before mutating the scene", () => {
    const editor = createEditor()
    const rectId = editor.createShape("RECTANGLE", 0, 0, 100, 100)
    const frameId = editor.createShape("FRAME", 120, 0, 100, 100)
    editor.updateNode(frameId, { locked: true })
    editor.undo.clear()
    const beforeScene = JSON.stringify(
      [...editor.graph.getAllNodes()].map((node) => ({
        id: node.id,
        childIds: node.childIds,
        locked: node.locked,
        parentId: node.parentId,
        type: node.type,
      }))
    )

    const invalidRequests = [
      {
        params: { type: "VECTOR" },
        message:
          "create_node type must be one of FRAME, RECTANGLE, ELLIPSE, LINE, POLYGON, STAR, or TEXT.",
      },
      {
        params: { type: "RECTANGLE", width: 0 },
        message: "create_node width must be greater than 0.",
      },
      {
        params: { parentId: "missing", type: "RECTANGLE" },
        code: "NODE_NOT_FOUND",
        message: "Parent node not found: missing",
      },
      {
        params: { parentId: rectId, type: "TEXT" },
        message: `Parent node ${rectId} cannot contain created nodes.`,
      },
      {
        params: { parentId: frameId, type: "TEXT" },
        code: "LOCKED_NODE",
        message: `Parent node is locked: ${frameId}`,
      },
      {
        params: { props: { text: "Nope" }, type: "RECTANGLE" },
        message: "Property text is not allowed for node type RECTANGLE.",
      },
    ]

    for (const [index, item] of invalidRequests.entries()) {
      const response = handleAgentCreateNode(editor, {
        id: `req_create_invalid_${index}`,
        method: "agent.create_node",
        params: item.params,
      })

      expect(response).toEqual({
        error: {
          code: item.code ?? "INVALID_REQUEST",
          message: item.message,
        },
        id: `req_create_invalid_${index}`,
        ok: false,
      })
    }

    expect(
      JSON.stringify(
        [...editor.graph.getAllNodes()].map((node) => ({
          id: node.id,
          childIds: node.childIds,
          locked: node.locked,
          parentId: node.parentId,
          type: node.type,
        }))
      )
    ).toBe(beforeScene)
    expect(editor.undo.canUndo).toBe(false)
  })

  it("deletes explicit node ids, skips locked targets, and restores on undo", () => {
    const { editor, rectId, textId } = createFixtureEditor()
    editor.updateNode(textId, { locked: true })
    editor.select([rectId, textId])
    editor.undo.clear()

    const response = handleAgentDeleteNode(editor, {
      id: "req_delete_1",
      method: "agent.delete_node",
      params: { ids: [rectId, textId] },
    })

    expect(response).toMatchObject({
      id: "req_delete_1",
      ok: true,
      result: {
        canUndoAfter: true,
        canUndoBefore: false,
        deletedNodeIds: [rectId],
        skippedLockedNodeIds: [textId],
        success: true,
      },
    })
    expect(editor.graph.getNode(rectId)).toBeUndefined()
    expect(editor.graph.getNode(textId)).toBeDefined()
    expect([...editor.state.selectedIds]).toEqual([textId])

    const undoResponse = handleAgentUndoAction(editor, {
      id: "req_delete_undo",
      method: "agent.undo_agent_action",
    })

    expect(undoResponse).toMatchObject({
      ok: true,
      result: { undoPerformed: true },
    })
    expect(editor.graph.getNode(rectId)).toMatchObject({
      name: "Card",
      type: "RECTANGLE",
    })
    expect([...editor.state.selectedIds]).toEqual([rectId, textId])
  })

  it("deletes multiple sibling subtrees and restores parent order", () => {
    const editor = createEditor()
    const firstId = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    const frameId = editor.createShape("FRAME", 120, 0, 120, 100)
    const childId = editor.createShape("TEXT", 10, 10, 80, 40, frameId)
    const thirdId = editor.createShape("ELLIPSE", 260, 0, 100, 80)
    const pageId = editor.state.currentPageId
    const beforeOrder = [...(editor.graph.getNode(pageId)?.childIds ?? [])]
    editor.select([childId, thirdId])
    editor.undo.clear()

    const response = handleAgentDeleteNode(editor, {
      id: "req_delete_order",
      method: "agent.delete_node",
      params: { ids: [firstId, frameId] },
    })

    expect(response).toMatchObject({
      ok: true,
      result: {
        deletedNodeIds: [firstId, frameId],
        skippedLockedNodeIds: [],
      },
    })
    expect(editor.graph.getNode(firstId)).toBeUndefined()
    expect(editor.graph.getNode(frameId)).toBeUndefined()
    expect(editor.graph.getNode(childId)).toBeUndefined()
    expect(editor.graph.getNode(pageId)?.childIds).toEqual([thirdId])
    expect([...editor.state.selectedIds]).toEqual([thirdId])

    handleAgentUndoAction(editor, {
      id: "req_delete_order_undo",
      method: "agent.undo_agent_action",
    })

    expect(editor.graph.getNode(pageId)?.childIds).toEqual(beforeOrder)
    expect(editor.graph.getNode(childId)).toMatchObject({
      parentId: frameId,
      type: "TEXT",
    })
    expect([...editor.state.selectedIds]).toEqual([childId, thirdId])
  })

  it("rejects unsafe delete_node requests before mutating the scene", () => {
    const editor = createEditor()
    const frameId = editor.createShape("FRAME", 0, 0, 200, 160)
    const childId = editor.createShape("RECTANGLE", 10, 10, 40, 40, frameId)
    const beforeScene = JSON.stringify([...editor.graph.getAllNodes()])

    const invalidRequests = [
      {
        params: { ids: [] },
        message:
          "delete_node ids must be a non-empty array of non-empty strings.",
      },
      {
        params: { ids: [frameId, frameId] },
        message: `delete_node ids contains duplicate node id ${frameId}.`,
      },
      {
        params: { ids: ["missing"] },
        code: "NODE_NOT_FOUND",
        message: "Node not found: missing",
      },
      {
        params: { ids: [editor.state.currentPageId] },
        message: `delete_node cannot delete root or page node: ${editor.state.currentPageId}`,
      },
      {
        params: { ids: [frameId, childId] },
        message: `delete_node cannot target both ancestor ${frameId} and descendant ${childId}.`,
      },
    ]

    for (const [index, item] of invalidRequests.entries()) {
      const response = handleAgentDeleteNode(editor, {
        id: `req_delete_invalid_${index}`,
        method: "agent.delete_node",
        params: item.params,
      })

      expect(response).toEqual({
        error: {
          code: item.code ?? "INVALID_REQUEST",
          message: item.message,
        },
        id: `req_delete_invalid_${index}`,
        ok: false,
      })
    }

    expect(JSON.stringify([...editor.graph.getAllNodes()])).toBe(beforeScene)
  })

  it("batch updates multiple nodes and reports per-operation results", () => {
    const { editor, rectId, textId } = createFixtureEditor()

    const beforeSceneVersion = editor.state.sceneVersion
    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_1",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.75, x: 24 } },
          { id: textId, props: { text: "Updated", fontSize: 20 } },
        ],
      },
    })

    expect(response).toMatchObject({
      id: "req_batch_1",
      ok: true,
      result: {
        changedNodeIds: [rectId, textId],
        operationResults: [
          {
            changed: true,
            changedKeys: ["opacity", "x"],
            id: rectId,
            index: 0,
          },
          {
            changed: true,
            changedKeys: ["text", "fontSize"],
            id: textId,
            index: 1,
          },
        ],
        sceneVersionBefore: beforeSceneVersion,
        sceneVersionAfter: expect.any(Number),
        success: true,
      },
    })
    expect(editor.graph.getNode(rectId)).toMatchObject({ opacity: 0.75, x: 24 })
    expect(editor.graph.getNode(textId)).toMatchObject({
      fontSize: 20,
      text: "Updated",
    })
  })

  it("undoes a batch update as one transaction", () => {
    const { editor, rectId, textId } = createFixtureEditor()
    editor.undo.clear()

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_undo",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.5 } },
          { id: textId, props: { text: "Batch text" } },
        ],
      },
    })

    expect(response).toMatchObject({
      ok: true,
      result: {
        canUndoAfter: true,
        canUndoBefore: false,
        changedNodeIds: [rectId, textId],
      },
    })
    expect(editor.graph.getNode(rectId)?.opacity).toBe(0.5)
    expect(editor.graph.getNode(textId)?.text).toBe("Batch text")

    const undoResponse = handleAgentUndoAction(editor, {
      id: "req_batch_undo_action",
      method: "agent.undo_agent_action",
    })

    expect(undoResponse).toMatchObject({
      id: "req_batch_undo_action",
      ok: true,
      result: {
        undoPerformed: true,
      },
    })
    expect(editor.graph.getNode(rectId)?.opacity).toBe(1)
    expect(editor.graph.getNode(textId)?.text).toBe("Hello")
  })

  it("rejects invalid batch operations before mutating any node", () => {
    const { editor, rectId, textId } = createFixtureEditor()
    const beforeRect = JSON.stringify(editor.graph.getNode(rectId))
    const beforeText = JSON.stringify(editor.graph.getNode(textId))

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_invalid",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.25 } },
          { id: textId, props: { fontSize: -1 } },
        ],
      },
    })

    expect(response).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message: "Invalid value for property fontSize.",
      },
      id: "req_batch_invalid",
      ok: false,
    })
    expect(JSON.stringify(editor.graph.getNode(rectId))).toBe(beforeRect)
    expect(JSON.stringify(editor.graph.getNode(textId))).toBe(beforeText)
  })

  it("rejects unsupported font families in direct text mutations", () => {
    const { editor, textId } = createFixtureEditor()
    const beforeText = JSON.stringify(editor.graph.getNode(textId))

    const response = handleAgentSetNodeProps(editor, {
      id: "req_font_family_invalid",
      method: "agent.set_node_props",
      params: {
        ids: [textId],
        props: { fontFamily: "Montserrat" },
      },
    })

    expect(response).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message: "Invalid value for property fontFamily.",
      },
      id: "req_font_family_invalid",
      ok: false,
    })
    expect(JSON.stringify(editor.graph.getNode(textId))).toBe(beforeText)
  })

  it("rejects missing batch node ids before mutating any node", () => {
    const { editor, rectId } = createFixtureEditor()
    const beforeRect = JSON.stringify(editor.graph.getNode(rectId))

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_missing",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.25 } },
          { id: "missing", props: { opacity: 0.75 } },
        ],
      },
    })

    expect(response).toEqual({
      error: {
        code: "NODE_NOT_FOUND",
        message: "Node not found: missing",
      },
      id: "req_batch_missing",
      ok: false,
    })
    expect(JSON.stringify(editor.graph.getNode(rectId))).toBe(beforeRect)
  })

  it("rejects duplicate batch node ids", () => {
    const { editor, rectId } = createFixtureEditor()

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_duplicate",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 0.25 } },
          { id: rectId, props: { x: 40 } },
        ],
      },
    })

    expect(response).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message: `batch_update operation 1 duplicates node id ${rectId}.`,
      },
      id: "req_batch_duplicate",
      ok: false,
    })
    expect(editor.graph.getNode(rectId)).toMatchObject({
      opacity: 1,
      x: 10,
    })
  })

  it("reports no-op batch operations without creating extra changes", () => {
    const { editor, rectId, textId } = createFixtureEditor()

    const response = handleAgentBatchUpdate(editor, {
      id: "req_batch_noop",
      method: "agent.batch_update",
      params: {
        operations: [
          { id: rectId, props: { opacity: 1 } },
          { id: textId, props: { name: "Caption" } },
        ],
      },
    })

    expect(response).toMatchObject({
      id: "req_batch_noop",
      ok: true,
      result: {
        changedNodeIds: [textId],
        operationResults: [
          {
            changed: false,
            changedKeys: [],
            id: rectId,
            index: 0,
          },
          {
            changed: true,
            changedKeys: ["name"],
            id: textId,
            index: 1,
          },
        ],
      },
    })
    expect(editor.graph.getNode(rectId)?.opacity).toBe(1)
    expect(editor.graph.getNode(textId)?.name).toBe("Caption")
  })

  it("updates selected node properties and tracks scene version", () => {
    const { editor, rectId } = createFixtureEditor()
    editor.state.selectedIds = new Set([rectId])

    const beforeSceneVersion = editor.state.sceneVersion
    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_1",
      method: "agent.set_node_props",
      params: {
        props: { opacity: 0.5, x: 30, y: 40 },
      },
    })

    expect(response).toMatchObject({
      id: "req_set_1",
      ok: true,
      result: {
        canUndoAfter: expect.any(Boolean),
        canUndoBefore: expect.any(Boolean),
        changedNodeIds: [rectId],
        sceneVersionBefore: beforeSceneVersion,
        sceneVersionAfter: expect.any(Number),
      },
    })
    expect(editor.state.sceneVersion).toBeGreaterThan(beforeSceneVersion)
    expect(editor.graph.getNode(rectId)).toMatchObject({
      opacity: 0.5,
      x: 30,
      y: 40,
    })
  })

  it("defaults to current selection when ids are omitted", () => {
    const { editor, rectId, textId } = createFixtureEditor()
    editor.state.selectedIds = new Set([textId])

    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_2",
      method: "agent.set_node_props",
      params: {
        props: { name: "Updated title" },
      },
    })
    const result = response.ok ? response.result : null

    expect(response).toMatchObject({
      ok: true,
      result: {
        canUndoAfter: true,
        changedNodeIds: [textId],
      },
    })
    expect(result).toHaveProperty("changedNodeIds", [textId])
    expect(editor.graph.getNode(textId)?.name).toBe("Updated title")
    expect(editor.graph.getNode(rectId)?.name).toBe("Card")
  })

  it("returns no-op when all values match current state", () => {
    const { editor, rectId } = createFixtureEditor()
    const beforeGraph = JSON.stringify(editor.graph.getNode(rectId))
    const beforeSceneVersion = editor.state.sceneVersion

    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_3",
      method: "agent.set_node_props",
      params: {
        ids: [rectId],
        props: { opacity: 1 },
      },
    })

    expect(response).toMatchObject({
      id: "req_set_3",
      ok: true,
      result: {
        canUndoAfter: expect.any(Boolean),
        canUndoBefore: expect.any(Boolean),
        changedNodeIds: [],
        sceneVersionBefore: beforeSceneVersion,
      },
    })
    expect(editor.state.sceneVersion).toBe(beforeSceneVersion)
    expect(JSON.stringify(editor.graph.getNode(rectId))).toBe(beforeGraph)
  })

  it("rejects invalid node properties for node type", () => {
    const { editor, rectId } = createFixtureEditor()

    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_4",
      method: "agent.set_node_props",
      params: {
        ids: [rectId],
        props: { textAlignHorizontal: "CENTER" },
      },
    })

    expect(response).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message:
          "Property textAlignHorizontal is not allowed for node type RECTANGLE.",
      },
      id: "req_set_4",
      ok: false,
    })
  })

  it("returns NODE_NOT_FOUND for missing ids", () => {
    const { editor } = createFixtureEditor()

    const response = handleAgentSetNodeProps(editor, {
      id: "req_set_5",
      method: "agent.set_node_props",
      params: {
        ids: ["missing"],
        props: { opacity: 0.2 },
      },
    })

    expect(response).toEqual({
      error: {
        code: "NODE_NOT_FOUND",
        message: "Node not found: missing",
      },
      id: "req_set_5",
      ok: false,
    })
  })

  it("undoes the last agent mutation", () => {
    const { editor, rectId } = createFixtureEditor()
    editor.undo.clear()

    const setResponse = handleAgentSetNodeProps(editor, {
      id: "req_set_6",
      method: "agent.set_node_props",
      params: {
        ids: [rectId],
        props: { opacity: 0.4 },
      },
    })
    const withChange = editor.graph.getNode(rectId)?.opacity
    expect(withChange).toBe(0.4)
    expect(setResponse).toMatchObject({
      id: "req_set_6",
      ok: true,
      result: {
        canUndoAfter: true,
        canUndoBefore: false,
        changedNodeIds: [rectId],
      },
    })

    const undoResponse = handleAgentUndoAction(editor, {
      id: "req_undo_1",
      method: "agent.undo_agent_action",
    })

    expect(undoResponse).toMatchObject({
      id: "req_undo_1",
      ok: true,
      result: {
        canUndoBefore: expect.any(Boolean),
        canUndoAfter: expect.any(Boolean),
        undoPerformed: true,
      },
    })
    expect(editor.graph.getNode(rectId)?.opacity).toBe(1)
  })

  it("returns NO_UNDO when no undo action is available", () => {
    const editor = {
      requestRender: () => {},
      undo: {
        canUndo: false,
      },
      undoAction: () => {},
    } as unknown as {
      requestRender: () => void
      undo: { canUndo: boolean }
      undoAction: () => void
    } as unknown as Editor

    const response = handleAgentUndoAction(editor, {
      id: "req_undo_2",
      method: "agent.undo_agent_action",
    })

    expect(response).toEqual({
      error: {
        code: "NO_UNDO",
        message: "No undo action is available for agent mutations.",
      },
      id: "req_undo_2",
      ok: false,
    })
  })
})
