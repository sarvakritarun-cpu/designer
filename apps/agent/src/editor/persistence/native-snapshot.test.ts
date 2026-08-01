import { readFileSync } from "node:fs"

import { createEditor } from "@open-pencil/core/editor"
import {
  serializeSceneGraph,
  type NodeType,
} from "@open-pencil/core/scene-graph"
import { describe, expect, it } from "vitest"

import {
  captureNativeDocumentSnapshot,
  decodeNativeDocumentSnapshot,
  decodeNativeSnapshotInline,
  encodeNativeDocumentSnapshot,
  MAX_NATIVE_SNAPSHOT_UNCOMPRESSED_BYTES,
} from "./native-snapshot"

const editorState = {
  activePageId: "0:2",
  activePageIndex: 0,
  documentTitle: "Lossless design",
  viewport: { panX: 12, panY: -8, zoom: 1.75 },
}

describe("native document snapshots", () => {
  it("decodes the committed schema-v1 golden fixture", async () => {
    const fixture = readFileSync(
      new URL("./fixtures/native-v1.opd.base64", import.meta.url),
      "utf8"
    ).trim()
    const restored = await decodeNativeDocumentSnapshot(
      Uint8Array.from(Buffer.from(fixture, "base64"))
    )

    expect(restored.capturedAt).toBe(0)
    expect(restored.editorState).toMatchObject({
      documentTitle: "Native v1 golden",
      viewport: { panX: 3, panY: -4, zoom: 1.25 },
    })
    expect(
      [...restored.graph.getAllNodes()].find(
        (node) => node.name === "Golden rectangle"
      )
    ).toMatchObject({ blendMode: "MULTIPLY", flipX: true, type: "RECTANGLE" })
  })

  it("round-trips editor-native properties without FIG conversion", async () => {
    const editor = createEditor()
    const groupId = editor.createShape("GROUP", 20, 30, 500, 300)
    const polygonId = editor.createShape("POLYGON", 50, 60, 180, 160)
    const textId = editor.createShape("TEXT", 80, 100, 320, 90)

    editor.updateNode(groupId, {
      blendMode: "MULTIPLY",
      flipY: true,
      isMask: true,
      maskType: "LUMINANCE",
      maxHeight: 600,
      maxWidth: 900,
      minHeight: 120,
      minWidth: 240,
    })
    editor.updateNode(polygonId, { pointCount: 8 })
    editor.updateNode(textId, {
      blendMode: "SCREEN",
      fontFamily: "Roboto",
      fontWeight: 300,
      italic: true,
      maxLines: 2,
      text: "Native snapshots preserve this text",
      textTruncation: "ENDING",
    })
    editor.graph.images.set("a".repeat(64), Uint8Array.of(1, 2, 3, 4))

    const capture = captureNativeDocumentSnapshot(editor.graph, {
      ...editorState,
      activePageId: editor.state.currentPageId,
    })
    const bytes = await encodeNativeDocumentSnapshot(capture)
    const restored = await decodeNativeDocumentSnapshot(bytes)

    expect(restored.editorState).toEqual({
      ...editorState,
      activePageId: editor.state.currentPageId,
    })
    expect(restored.graph.getNode(groupId)).toMatchObject({
      blendMode: "MULTIPLY",
      flipY: true,
      isMask: true,
      maskType: "LUMINANCE",
      maxHeight: 600,
      maxWidth: 900,
      minHeight: 120,
      minWidth: 240,
      type: "GROUP",
    })
    expect(restored.graph.getNode(polygonId)).toMatchObject({
      pointCount: 8,
      type: "POLYGON",
    })
    expect(restored.graph.getNode(textId)).toMatchObject({
      blendMode: "SCREEN",
      fontFamily: "Roboto",
      fontWeight: 300,
      italic: true,
      maxLines: 2,
      textTruncation: "ENDING",
    })
    expect(restored.graph.images.get("a".repeat(64))).toEqual(
      Uint8Array.of(1, 2, 3, 4)
    )
  })

  it("round-trips every node type and complete serialized graph state", async () => {
    const editor = createEditor()
    const graph = editor.graph
    const pageId = editor.state.currentPageId
    const nodeTypes = [
      "RECTANGLE",
      "ROUNDED_RECTANGLE",
      "ELLIPSE",
      "TEXT",
      "LINE",
      "STAR",
      "POLYGON",
      "VECTOR",
      "BOOLEAN_OPERATION",
      "GROUP",
      "SECTION",
      "COMPONENT",
      "COMPONENT_SET",
      "INSTANCE",
      "CONNECTOR",
      "SHAPE_WITH_TEXT",
    ] satisfies NodeType[]
    const nodes = nodeTypes.map((type, index) =>
      graph.createNode(type, pageId, {
        height: 50 + index,
        name: `Fixture ${type}`,
        width: 100 + index,
        x: index * 10,
        y: index * 5,
      })
    )
    const fixture = nodes[3]
    const component = nodes.find((node) => node.type === "COMPONENT")
    const instance = nodes.find((node) => node.type === "INSTANCE")
    if (!fixture || !component || !instance)
      throw new Error("Fixture nodes missing")

    Object.assign(fixture, {
      arcData: { endingAngle: 270, innerRadius: 0.4, startingAngle: 20 },
      blendMode: "HARD_LIGHT",
      borderBottomWeight: 4,
      borderLeftWeight: 3,
      borderRightWeight: 2,
      borderTopWeight: 1,
      boundVariables: { opacity: "variable:opacity" },
      clipsContent: true,
      componentKey: "component-key",
      componentPropertyDefinitions: [
        {
          defaultValue: "Primary",
          id: "property:variant",
          name: "Variant",
          type: "VARIANT",
          variantOptions: ["Primary", "Secondary"],
        },
      ],
      componentPropertyValues: { "property:variant": "Secondary" },
      cornerRadius: 12,
      cornerSmoothing: 0.65,
      counterAxisAlign: "STRETCH",
      counterAxisAlignContent: "SPACE_BETWEEN",
      counterAxisSizing: "HUG",
      counterAxisSpacing: 9,
      dashPattern: [4, 2],
      effects: [
        {
          blendMode: "MULTIPLY",
          color: { a: 0.4, b: 0, g: 0, r: 0 },
          offset: { x: 3, y: 6 },
          radius: 12,
          spread: 2,
          type: "DROP_SHADOW",
          visible: true,
        },
      ],
      figmaDerivedLayout: { height: 51, width: 103, x: 4, y: 5 },
      figmaDerivedTextGlyphs: [
        { commandsBlob: Uint8Array.of(1, 2), fontSize: 17, x: 2, y: 3 },
      ],
      fillGeometry: [
        { commandsBlob: Uint8Array.of(10, 20, 30), windingRule: "EVENODD" },
      ],
      fills: [
        {
          blendMode: "OVERLAY",
          color: { a: 1, b: 0.3, g: 0.2, r: 0.1 },
          gradientStops: [
            { color: { a: 1, b: 0, g: 0, r: 1 }, position: 0 },
            { color: { a: 1, b: 1, g: 0, r: 0 }, position: 1 },
          ],
          gradientTransform: [1, 0, 0, 1, 0.2, 0.3],
          opacity: 0.8,
          type: "GRADIENT_LINEAR",
          visible: true,
        },
      ],
      flipX: true,
      flipY: true,
      fontFamily: "Avenir Next",
      fontFeatures: [{ enabled: true, tag: "liga" }],
      fontSize: 31,
      fontVariations: [{ axis: "wght", value: 375 }],
      fontWeight: 375,
      gridColumnGap: 11,
      gridPosition: { column: 2, columnSpan: 3, row: 1, rowSpan: 2 },
      gridRowGap: 13,
      gridTemplateColumns: [
        { sizing: "FR", value: 1 },
        { sizing: "FIXED", value: 120 },
      ],
      gridTemplateRows: [{ sizing: "AUTO", value: 0 }],
      horizontalConstraint: "SCALE",
      independentCorners: true,
      independentStrokeWeights: true,
      internalOnly: true,
      isMask: true,
      isPublishable: true,
      isSymbolPublishable: true,
      italic: true,
      itemReverseZIndex: true,
      itemSpacing: 8,
      layoutAlignSelf: "BASELINE",
      layoutDirection: "RTL",
      layoutGrow: 2,
      layoutMode: "GRID",
      layoutPositioning: "ABSOLUTE",
      layoutWrap: "WRAP",
      letterSpacing: 1.25,
      lineHeight: 42,
      locked: true,
      maskType: "VECTOR",
      maxHeight: 900,
      maxLines: 3,
      maxWidth: 1200,
      minHeight: 40,
      minWidth: 80,
      opacity: 0.63,
      overrideKey: "override-key",
      overrides: { nested: { enabled: true }, text: "Override" },
      paddingBottom: 4,
      paddingLeft: 5,
      paddingRight: 3,
      paddingTop: 2,
      pluginData: [{ key: "key", pluginId: "plugin", value: "value" }],
      pluginRelaunchData: [
        {
          command: "edit",
          isDeleted: false,
          message: "Edit fixture",
          pluginId: "plugin",
        },
      ],
      pointCount: 9,
      primaryAxisAlign: "SPACE_BETWEEN",
      primaryAxisSizing: "FILL",
      publishedVersion: "4",
      publishId: "publish-id",
      rotation: 17.5,
      sharedSymbolVersion: "3",
      source: {
        fig: {
          componentPropAssignments: [{ id: "property:variant" }],
          derivedSymbolData: [{ nested: true }],
          derivedSymbolDataLayoutVersion: 2,
          layout: { stackMode: "GRID", stackSpacing: 8 },
          rawNodeFields: { futureField: Uint8Array.of(7, 8, 9) },
          rawSize: { x: 100, y: 50 },
          rawTransform: [1, 0, 0, 1, 10, 20],
          symbolOverrides: [{ value: "kept" }],
          uniformScaleFactor: 1.25,
        },
        format: "fig",
        id: "fig-node-id",
        orderKey: "a1",
      },
      sourceLibraryKey: "library-key",
      starInnerRadius: 0.44,
      strokes: [
        {
          align: "OUTSIDE",
          cap: "ROUND",
          color: { a: 1, b: 0.5, g: 0.4, r: 0.3 },
          dashPattern: [5, 3],
          join: "BEVEL",
          opacity: 0.75,
          visible: true,
          weight: 3,
        },
      ],
      strokesIncludedInLayout: true,
      strokeGeometry: [
        { commandsBlob: Uint8Array.of(40, 50), windingRule: "NONZERO" },
      ],
      strokeMiterLimit: 8,
      styleRuns: [
        {
          length: 4,
          start: 0,
          style: {
            fontFamily: "Georgia",
            fontFeatures: [{ enabled: false, tag: "kern" }],
            fontSize: 19,
            fontVariations: [{ axis: "wdth", value: 90 }],
            fontWeight: 650,
            italic: true,
            letterSpacing: -0.3,
            lineHeight: 23,
            textDecoration: "UNDERLINE",
          },
        },
      ],
      symbolDescription: "Lossless component metadata",
      symbolLinks: [{ displayName: "Docs", uri: "https://example.test" }],
      text: "Mixed style text with every property",
      textAlignHorizontal: "JUSTIFIED",
      textAlignVertical: "BOTTOM",
      textAutoResize: "TRUNCATE",
      textCase: "TITLE",
      textDecoration: "STRIKETHROUGH",
      textDirection: "RTL",
      textPicture: Uint8Array.of(11, 12, 13),
      textTruncation: "ENDING",
      variantPropSpecs: [{ propDefId: "property:variant", value: "Primary" }],
      vectorNetwork: {
        regions: [{ loops: [[0, 1, 2]], windingRule: "EVENODD" }],
        segments: [
          {
            end: 1,
            start: 0,
            tangentEnd: { x: 0, y: 0 },
            tangentStart: { x: 1, y: 2 },
          },
        ],
        vertices: [
          { handleMirroring: "ANGLE_AND_LENGTH", x: 0, y: 0 },
          { cornerRadius: 4, x: 10, y: 10 },
        ],
      },
      verticalConstraint: "STRETCH",
      visible: false,
    })
    instance.componentId = component.id
    graph.instanceIndex.set(component.id, new Set([instance.id]))
    graph.documentColorSpace = "srgb"
    graph.figKiwiVersion = 123
    graph.figSchemaDeflated = Uint8Array.of(99, 98, 97)
    graph.images.set("fixture-image", Uint8Array.of(1, 4, 9, 16))
    const collection = graph.createCollection("Theme")
    const variable = graph.createVariable("Accent", "COLOR", collection.id, {
      a: 1,
      b: 0.3,
      g: 0.2,
      r: 0.1,
    })
    graph.activeMode.set(collection.id, collection.defaultModeId)
    fixture.boundVariables.opacity = variable.id

    const captured = captureNativeDocumentSnapshot(graph, {
      ...editorState,
      activePageId: pageId,
    })
    const restored = await decodeNativeDocumentSnapshot(
      await encodeNativeDocumentSnapshot(captured)
    )

    expect(
      new Set([...restored.graph.getAllNodes()].map((node) => node.type))
    ).toEqual(new Set(["CANVAS", "FRAME", ...nodeTypes]))
    expect(serializeSceneGraph(restored.graph)).toEqual(captured.graph)
  })

  it("rejects corrupt and unsupported envelopes", async () => {
    const editor = createEditor()
    const bytes = await encodeNativeDocumentSnapshot(
      captureNativeDocumentSnapshot(editor.graph, {
        ...editorState,
        activePageId: editor.state.currentPageId,
      })
    )

    const corrupt = bytes.slice()
    corrupt[0] = 0
    expect(() => decodeNativeSnapshotInline(corrupt)).toThrow(
      "invalid signature"
    )

    const unsupported = bytes.slice()
    unsupported[4] = 9
    expect(() => decodeNativeSnapshotInline(unsupported)).toThrow(
      "version is unsupported"
    )

    const oversized = bytes.slice()
    new DataView(oversized.buffer).setUint32(
      8,
      MAX_NATIVE_SNAPSHOT_UNCOMPRESSED_BYTES + 1,
      true
    )
    expect(() => decodeNativeSnapshotInline(oversized)).toThrow(
      "decompressed size is invalid"
    )
  })

  it("rejects invalid scene relationships before encoding", async () => {
    const editor = createEditor()
    const capture = captureNativeDocumentSnapshot(editor.graph, {
      ...editorState,
      activePageId: editor.state.currentPageId,
    })
    const page = capture.graph.nodes.find(
      ([id]) => id === editor.state.currentPageId
    )
    if (!page) throw new Error("Test page missing")
    page[1].parentId = "missing"

    await expect(encodeNativeDocumentSnapshot(capture)).rejects.toThrow(
      "parent-child relationships are invalid"
    )
  })

  it("uses the captured page index when the active page ID is stale", async () => {
    const editor = createEditor()
    const secondPage = editor.graph.addPage("Page 2")
    const capture = captureNativeDocumentSnapshot(editor.graph, {
      ...editorState,
      activePageId: "deleted-page",
      activePageIndex: 1,
    })

    const restored = await decodeNativeDocumentSnapshot(
      await encodeNativeDocumentSnapshot(capture)
    )
    expect(restored.editorState.activePageId).toBe(secondPage.id)
    expect(restored.editorState.activePageIndex).toBe(1)
  })
})
