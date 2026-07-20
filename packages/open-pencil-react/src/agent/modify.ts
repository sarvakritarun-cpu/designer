import {
  BLACK,
  DEFAULT_SHADOW_COLOR,
  DEFAULT_FRAME_FILL,
  DEFAULT_SHAPE_FILL,
  SECTION_DEFAULT_FILL,
  SECTION_DEFAULT_STROKE,
} from "@open-pencil/core/constants"
import type { Editor } from "@open-pencil/core/editor"
import { FigmaAPI } from "@open-pencil/core/figma-api"
import type {
  BlendMode,
  Effect,
  Fill,
  LayoutAlign,
  LayoutAlignSelf,
  LayoutCounterAlign,
  LayoutDirection,
  LayoutMode,
  LayoutSizing,
  LayoutWrap,
  NodeType,
  SceneNode,
  Stroke,
  StrokeCap,
  StrokeJoin,
  TextAlignVertical,
  TextAutoResize,
  TextCase,
  TextDecoration,
  TextDirection,
} from "@open-pencil/core/scene-graph"
import { SkiaRenderer } from "@open-pencil/core/canvas"
import { getCanvasKit } from "@open-pencil/core/canvaskit"
import {
  renderNodesToImage,
  type RasterExportFormat,
} from "@open-pencil/core/io"
import { ALL_TOOLS, type ParamDef, type ToolDef } from "@open-pencil/core/tools"
import {
  getDesignerAssetContentPath,
  ImportSvgFromAssetInputSchema,
  SetImageFillFromAssetInputSchema,
} from "@workspace/agent-contracts"
import type { CanvasKit } from "canvaskit-wasm"
import svgpath from "svgpath"

import {
  createAgentBridgeErrorResponse,
  createAgentBridgeSuccessResponse,
  type AgentBridgeRequest,
  type AgentBridgeResponse,
} from "./protocol"
import {
  isSupportedAgentFontFamily,
  isSupportedAgentFontStyle,
  isSupportedAgentFontWeight,
  SUPPORTED_AGENT_FONT_FAMILIES,
  SUPPORTED_AGENT_FONT_STYLES,
  SUPPORTED_AGENT_FONT_WEIGHTS,
} from "./fonts"
import { focusAgentSelection } from "./viewport"

type AgentBridgeParams = Record<string, unknown>

type NodePatch = Record<string, unknown>

type MutationOperation = {
  changedKeys: string[]
  id: string
  patch: NodePatch
}

type BatchUpdateOperationInput = {
  id: string
  props: Record<string, unknown>
}

type BatchUpdateOperationResult = {
  changed: boolean
  changedKeys: string[]
  id: string
  index: number
}

type CreateNodeType =
  "FRAME" | "RECTANGLE" | "ELLIPSE" | "LINE" | "POLYGON" | "STAR" | "TEXT"

type RenderDesignNodeType = CreateNodeType | "GROUP" | "SECTION"

type CreateNodeParams = {
  height: number
  parentId: string
  props: Record<string, unknown>
  type: CreateNodeType
  width: number
  x: number
  y: number
}

type DeletedNodeEntry = {
  id: string
  parentId: string
  parentIndex: number
  snapshots: Map<string, SceneNode>
}

type RenderDesignNode = {
  children: RenderDesignNode[]
  height: number
  props: Record<string, unknown>
  type: RenderDesignNodeType
  width: number
  x: number
  y: number
}

type RenderDesignParams = {
  parentId: string
  placement: "append-right" | "explicit"
  root: RenderDesignNode
}

const ALLOWED_TEXT_KEYS = new Set([
  "blendMode",
  "bottomLeftRadius",
  "bottomRightRadius",
  "clipsContent",
  "cornerRadius",
  "cornerSmoothing",
  "counterAxisAlign",
  "counterAxisAlignContent",
  "counterAxisSizing",
  "counterAxisSpacing",
  "dashPattern",
  "effects",
  "fills",
  "fontFamily",
  "fontFeatures",
  "fontSize",
  "fontVariations",
  "fontWeight",
  "height",
  "horizontalConstraint",
  "independentCorners",
  "independentStrokeWeights",
  "isMask",
  "italic",
  "itemReverseZIndex",
  "itemSpacing",
  "layoutAlignSelf",
  "layoutDirection",
  "layoutGrow",
  "layoutMode",
  "layoutPositioning",
  "layoutWrap",
  "letterSpacing",
  "lineHeight",
  "maskType",
  "maxHeight",
  "maxLines",
  "maxWidth",
  "minHeight",
  "minWidth",
  "name",
  "opacity",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "primaryAxisAlign",
  "primaryAxisSizing",
  "rotation",
  "strokeCap",
  "strokeJoin",
  "strokeMiterLimit",
  "strokes",
  "strokesIncludedInLayout",
  "styleRuns",
  "text",
  "textAlignHorizontal",
  "textAlignVertical",
  "textAutoResize",
  "textCase",
  "textDecoration",
  "textDirection",
  "textTruncation",
  "topLeftRadius",
  "topRightRadius",
  "verticalConstraint",
  "visible",
  "x",
  "y",
  "width",
])

const ALLOWED_COMMON_KEYS = new Set([
  "arcData",
  "blendMode",
  "borderBottomWeight",
  "borderLeftWeight",
  "borderRightWeight",
  "borderTopWeight",
  "bottomLeftRadius",
  "bottomRightRadius",
  "clipsContent",
  "cornerRadius",
  "cornerSmoothing",
  "counterAxisAlign",
  "counterAxisAlignContent",
  "counterAxisSizing",
  "counterAxisSpacing",
  "dashPattern",
  "effects",
  "fills",
  "flipX",
  "flipY",
  "gridColumnGap",
  "gridPosition",
  "gridRowGap",
  "gridTemplateColumns",
  "gridTemplateRows",
  "height",
  "horizontalConstraint",
  "independentCorners",
  "independentStrokeWeights",
  "isMask",
  "itemReverseZIndex",
  "itemSpacing",
  "layoutAlignSelf",
  "layoutDirection",
  "layoutGrow",
  "layoutMode",
  "layoutPositioning",
  "layoutWrap",
  "maskType",
  "maxHeight",
  "maxWidth",
  "minHeight",
  "minWidth",
  "name",
  "opacity",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "pointCount",
  "primaryAxisAlign",
  "primaryAxisSizing",
  "rotation",
  "starInnerRadius",
  "strokeCap",
  "strokeJoin",
  "strokeMiterLimit",
  "strokes",
  "strokesIncludedInLayout",
  "topLeftRadius",
  "topRightRadius",
  "verticalConstraint",
  "visible",
  "x",
  "y",
  "width",
])

const MAX_RENDER_DESIGN_DEPTH = 8
const MAX_RENDER_DESIGN_NODES = 200

const CREATE_NODE_TYPES = new Set<CreateNodeType>([
  "FRAME",
  "RECTANGLE",
  "ELLIPSE",
  "LINE",
  "POLYGON",
  "STAR",
  "TEXT",
])

const CREATE_PARENT_TYPES = new Set(["CANVAS", "FRAME", "GROUP", "SECTION"])

const RENDER_DESIGN_NODE_TYPES = new Set<RenderDesignNodeType>([
  "FRAME",
  "GROUP",
  "SECTION",
  "RECTANGLE",
  "ELLIPSE",
  "LINE",
  "POLYGON",
  "STAR",
  "TEXT",
])

const RENDER_DESIGN_CONTAINER_TYPES = new Set<RenderDesignNodeType>([
  "FRAME",
  "GROUP",
  "SECTION",
])

function isRecord(value: unknown): value is AgentBridgeParams {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

const BLEND_MODES = new Set<BlendMode>([
  "NORMAL",
  "DARKEN",
  "MULTIPLY",
  "COLOR_BURN",
  "LIGHTEN",
  "SCREEN",
  "COLOR_DODGE",
  "OVERLAY",
  "SOFT_LIGHT",
  "HARD_LIGHT",
  "DIFFERENCE",
  "EXCLUSION",
  "HUE",
  "SATURATION",
  "COLOR",
  "LUMINOSITY",
  "PASS_THROUGH",
])
const CONSTRAINT_TYPES = new Set<SceneNode["horizontalConstraint"]>([
  "MIN",
  "CENTER",
  "MAX",
  "STRETCH",
  "SCALE",
])
const EFFECT_TYPES = new Set<Effect["type"]>([
  "DROP_SHADOW",
  "INNER_SHADOW",
  "LAYER_BLUR",
  "BACKGROUND_BLUR",
  "FOREGROUND_BLUR",
])
const FILL_TYPES = new Set<Fill["type"]>([
  "SOLID",
  "GRADIENT_LINEAR",
  "GRADIENT_RADIAL",
  "GRADIENT_ANGULAR",
  "GRADIENT_DIAMOND",
  "IMAGE",
  "VIDEO",
  "PATTERN",
  "NOISE",
  "CUSTOM",
])
const IMAGE_SCALE_MODES = new Set<Fill["imageScaleMode"]>([
  "FILL",
  "FIT",
  "CROP",
  "TILE",
])
const LAYOUT_ALIGNS = new Set<LayoutAlign>([
  "MIN",
  "CENTER",
  "MAX",
  "SPACE_BETWEEN",
])
const LAYOUT_ALIGN_SELF = new Set<LayoutAlignSelf>([
  "AUTO",
  "MIN",
  "CENTER",
  "MAX",
  "STRETCH",
  "BASELINE",
])
const LAYOUT_COUNTER_ALIGNS = new Set<LayoutCounterAlign>([
  "MIN",
  "CENTER",
  "MAX",
  "STRETCH",
  "BASELINE",
])
const LAYOUT_DIRECTIONS = new Set<LayoutDirection>(["AUTO", "LTR", "RTL"])
const LAYOUT_MODES = new Set<LayoutMode>([
  "NONE",
  "HORIZONTAL",
  "VERTICAL",
  "GRID",
])
const LAYOUT_SIZING = new Set<LayoutSizing>(["FIXED", "HUG", "FILL"])
const LAYOUT_WRAP = new Set<LayoutWrap>(["NO_WRAP", "WRAP"])
const MASK_TYPES = new Set<SceneNode["maskType"]>([
  "ALPHA",
  "VECTOR",
  "LUMINANCE",
])
const STROKE_ALIGNS = new Set<Stroke["align"]>(["INSIDE", "CENTER", "OUTSIDE"])
const STROKE_CAPS = new Set<StrokeCap>([
  "NONE",
  "ROUND",
  "SQUARE",
  "ARROW_LINES",
  "ARROW_EQUILATERAL",
])
const STROKE_JOINS = new Set<StrokeJoin>(["MITER", "BEVEL", "ROUND"])
const TEXT_ALIGN_HORIZONTAL = new Set<SceneNode["textAlignHorizontal"]>([
  "LEFT",
  "CENTER",
  "RIGHT",
  "JUSTIFIED",
])
const TEXT_ALIGN_VERTICAL = new Set<TextAlignVertical>([
  "TOP",
  "CENTER",
  "BOTTOM",
])
const TEXT_AUTO_RESIZE = new Set<TextAutoResize>([
  "NONE",
  "HEIGHT",
  "WIDTH_AND_HEIGHT",
  "TRUNCATE",
])
const TEXT_CASE = new Set<TextCase>(["ORIGINAL", "UPPER", "LOWER", "TITLE"])
const TEXT_DECORATION = new Set<TextDecoration>([
  "NONE",
  "UNDERLINE",
  "STRIKETHROUGH",
])
const TEXT_DIRECTIONS = new Set<TextDirection>(["AUTO", "LTR", "RTL"])
const TEXT_TRUNCATION = new Set<SceneNode["textTruncation"]>([
  "DISABLED",
  "ENDING",
])

const INVALID_PROP = Symbol("invalid_agent_prop")

type NormalizedPropValue = unknown | typeof INVALID_PROP

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function clampUnit(value: number) {
  if (value < 0) {
    return null
  }
  if (value <= 1) {
    return value
  }
  return value <= 255 ? value / 255 : null
}

function normalizeColor(value: unknown) {
  if (!isRecord(value)) {
    return null
  }

  const r = clampUnit(isFiniteNumber(value.r) ? value.r : Number.NaN)
  const g = clampUnit(isFiniteNumber(value.g) ? value.g : Number.NaN)
  const b = clampUnit(isFiniteNumber(value.b) ? value.b : Number.NaN)
  const a =
    value.a === undefined
      ? undefined
      : clampUnit(isFiniteNumber(value.a) ? value.a : Number.NaN)

  if (r === null || g === null || b === null || a === null) {
    return null
  }

  return a === undefined ? { b, g, r } : { a, b, g, r }
}

function normalizeBoolean(value: unknown): NormalizedPropValue {
  return typeof value === "boolean" ? value : INVALID_PROP
}

function normalizeFiniteNumber(value: unknown): NormalizedPropValue {
  return isFiniteNumber(value) ? value : INVALID_PROP
}

function normalizeNonNegativeNumber(value: unknown): NormalizedPropValue {
  return isFiniteNumber(value) && value >= 0 ? value : INVALID_PROP
}

function normalizePositiveNumber(value: unknown): NormalizedPropValue {
  return isFiniteNumber(value) && value > 0 ? value : INVALID_PROP
}

function normalizeNullableNonNegativeNumber(
  value: unknown
): NormalizedPropValue {
  return value === null || (isFiniteNumber(value) && value >= 0)
    ? value
    : INVALID_PROP
}

function normalizeString(value: unknown): NormalizedPropValue {
  return typeof value === "string" ? value : INVALID_PROP
}

function normalizeSupportedFontFamily(value: unknown): NormalizedPropValue {
  return typeof value === "string" && isSupportedAgentFontFamily(value)
    ? value
    : INVALID_PROP
}

function normalizeSupportedFontWeight(value: unknown): NormalizedPropValue {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    isSupportedAgentFontWeight(value)
    ? value
    : INVALID_PROP
}

function normalizeSupportedItalic(value: unknown): NormalizedPropValue {
  return value === false ? false : INVALID_PROP
}

function normalizeIntegerInRange(min: number, max: number) {
  return (value: unknown): NormalizedPropValue =>
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
      ? value
      : INVALID_PROP
}

function normalizeEnum<T extends string>(allowed: Set<T>) {
  return (value: unknown): NormalizedPropValue =>
    typeof value === "string" && allowed.has(value as T) ? value : INVALID_PROP
}

function normalizeNumberArray(value: unknown): NormalizedPropValue {
  return Array.isArray(value) && value.every(isFiniteNumber)
    ? [...value]
    : INVALID_PROP
}

function normalizeGridTracks(value: unknown): NormalizedPropValue {
  if (!Array.isArray(value)) {
    return INVALID_PROP
  }

  const tracks = []
  for (const item of value) {
    if (!isRecord(item)) {
      return INVALID_PROP
    }
    if (
      !["FIXED", "FR", "AUTO"].includes(String(item.sizing)) ||
      !isFiniteNumber(item.value) ||
      item.value < 0
    ) {
      return INVALID_PROP
    }
    tracks.push({ sizing: item.sizing, value: item.value })
  }
  return tracks
}

function normalizeGridPosition(value: unknown): NormalizedPropValue {
  if (value === null) {
    return null
  }
  if (!isRecord(value)) {
    return INVALID_PROP
  }
  for (const key of ["column", "row", "columnSpan", "rowSpan"] as const) {
    if (!isFiniteNumber(value[key]) || value[key] < 0) {
      return INVALID_PROP
    }
  }
  return {
    column: value.column,
    columnSpan: value.columnSpan,
    row: value.row,
    rowSpan: value.rowSpan,
  }
}

function normalizeArcData(value: unknown): NormalizedPropValue {
  if (value === null) {
    return null
  }
  if (!isRecord(value)) {
    return INVALID_PROP
  }
  for (const key of ["startingAngle", "endingAngle", "innerRadius"] as const) {
    if (!isFiniteNumber(value[key])) {
      return INVALID_PROP
    }
  }
  return {
    endingAngle: value.endingAngle,
    innerRadius: value.innerRadius,
    startingAngle: value.startingAngle,
  }
}

function normalizeGradientStops(value: unknown) {
  if (!Array.isArray(value)) {
    return null
  }

  const stops = []
  for (const stop of value) {
    if (!isRecord(stop) || !isFiniteNumber(stop.position)) {
      return null
    }
    const color = normalizeColor(stop.color)
    if (!color) {
      return null
    }
    stops.push({
      color,
      position: Math.min(1, Math.max(0, stop.position)),
    })
  }
  return stops
}

function normalizeFill(value: unknown) {
  if (!isRecord(value)) {
    return null
  }

  const rawType = typeof value.type === "string" ? value.type : "SOLID"
  if (!FILL_TYPES.has(rawType as Fill["type"])) {
    return null
  }
  const type = rawType as Fill["type"]
  const gradientStops = normalizeGradientStops(value.gradientStops)
  const color =
    normalizeColor(value.color) ??
    (gradientStops && gradientStops.length > 0 ? gradientStops[0].color : null)

  if (type !== "IMAGE" && !color) {
    return null
  }
  if (
    type === "IMAGE" &&
    (typeof value.imageHash !== "string" || value.imageHash.length === 0)
  ) {
    return null
  }

  const fill: Record<string, unknown> = {
    ...value,
    color: color ?? structuredClone(BLACK),
    opacity:
      isFiniteNumber(value.opacity) && value.opacity >= 0 && value.opacity <= 1
        ? value.opacity
        : 1,
    type,
    visible: typeof value.visible === "boolean" ? value.visible : true,
  }

  if (value.blendMode !== undefined) {
    if (
      typeof value.blendMode !== "string" ||
      !BLEND_MODES.has(value.blendMode as BlendMode)
    ) {
      return null
    }
    fill.blendMode = value.blendMode
  }
  if (gradientStops) {
    fill.gradientStops = gradientStops
  }
  if (value.gradientTransform !== undefined) {
    if (!isRecord(value.gradientTransform)) {
      return null
    }
    fill.gradientTransform = { ...value.gradientTransform }
  }
  if (value.imageScaleMode !== undefined) {
    if (
      typeof value.imageScaleMode !== "string" ||
      !IMAGE_SCALE_MODES.has(value.imageScaleMode as Fill["imageScaleMode"])
    ) {
      return null
    }
    fill.imageScaleMode = value.imageScaleMode
  }

  return fill as unknown as Fill
}

function normalizeFills(value: unknown): NormalizedPropValue {
  if (!Array.isArray(value)) {
    return INVALID_PROP
  }

  const fills = []
  for (const item of value) {
    const fill = normalizeFill(item)
    if (!fill) {
      return INVALID_PROP
    }
    fills.push(fill)
  }
  return fills
}

function normalizeStroke(value: unknown) {
  if (!isRecord(value)) {
    return null
  }
  const color = normalizeColor(value.color)
  if (!color) {
    return null
  }

  const stroke: Record<string, unknown> = {
    ...value,
    align:
      typeof value.align === "string" &&
      STROKE_ALIGNS.has(value.align as Stroke["align"])
        ? value.align
        : "INSIDE",
    color,
    opacity:
      isFiniteNumber(value.opacity) && value.opacity >= 0 && value.opacity <= 1
        ? value.opacity
        : 1,
    visible: typeof value.visible === "boolean" ? value.visible : true,
    weight: isFiniteNumber(value.weight) && value.weight > 0 ? value.weight : 1,
  }

  if (value.cap !== undefined) {
    if (
      typeof value.cap !== "string" ||
      !STROKE_CAPS.has(value.cap as StrokeCap)
    ) {
      return null
    }
    stroke.cap = value.cap
  }
  if (value.join !== undefined) {
    if (
      typeof value.join !== "string" ||
      !STROKE_JOINS.has(value.join as StrokeJoin)
    ) {
      return null
    }
    stroke.join = value.join
  }
  if (value.dashPattern !== undefined) {
    const dashPattern = normalizeNumberArray(value.dashPattern)
    if (dashPattern === INVALID_PROP) {
      return null
    }
    stroke.dashPattern = dashPattern
  }

  return stroke as unknown as Stroke
}

function normalizeStrokes(value: unknown): NormalizedPropValue {
  if (!Array.isArray(value)) {
    return INVALID_PROP
  }

  const strokes = []
  for (const item of value) {
    const stroke = normalizeStroke(item)
    if (!stroke) {
      return INVALID_PROP
    }
    strokes.push(stroke)
  }
  return strokes
}

function normalizeEffect(value: unknown) {
  if (!isRecord(value)) {
    return null
  }
  if (
    typeof value.type !== "string" ||
    !EFFECT_TYPES.has(value.type as Effect["type"])
  ) {
    return null
  }

  const isBlur =
    value.type === "FOREGROUND_BLUR" ||
    value.type === "BACKGROUND_BLUR" ||
    value.type === "LAYER_BLUR"
  const color =
    normalizeColor(value.color) ??
    (isBlur
      ? { a: 0, b: 0, g: 0, r: 0 }
      : structuredClone(DEFAULT_SHADOW_COLOR))
  const offset = isRecord(value.offset) ? value.offset : {}

  return {
    ...value,
    color,
    offset: {
      x: isFiniteNumber(offset.x) ? offset.x : 0,
      y: isFiniteNumber(offset.y) ? offset.y : isBlur ? 0 : 4,
    },
    radius:
      isFiniteNumber(value.radius) && value.radius >= 0 ? value.radius : 4,
    spread: isFiniteNumber(value.spread) ? value.spread : 0,
    type: value.type,
    visible: typeof value.visible === "boolean" ? value.visible : true,
  } as Effect
}

function normalizeEffects(value: unknown): NormalizedPropValue {
  if (!Array.isArray(value)) {
    return INVALID_PROP
  }

  const effects = []
  for (const item of value) {
    const effect = normalizeEffect(item)
    if (!effect) {
      return INVALID_PROP
    }
    effects.push(effect)
  }
  return effects
}

function normalizeStyleRuns(value: unknown): NormalizedPropValue {
  if (!Array.isArray(value)) {
    return INVALID_PROP
  }

  const runs = []
  for (const run of value) {
    if (
      !isRecord(run) ||
      !isFiniteNumber(run.start) ||
      !isFiniteNumber(run.length)
    ) {
      return INVALID_PROP
    }
    const style = isRecord(run.style) ? { ...run.style } : {}
    if (style.fills !== undefined) {
      const fills = normalizeFills(style.fills)
      if (fills === INVALID_PROP) {
        return INVALID_PROP
      }
      style.fills = fills
    }
    if (
      style.fontFamily !== undefined &&
      !isSupportedAgentFontFamily(String(style.fontFamily))
    ) {
      return INVALID_PROP
    }
    if (
      style.fontWeight !== undefined &&
      !(
        typeof style.fontWeight === "number" &&
        isSupportedAgentFontWeight(style.fontWeight)
      )
    ) {
      return INVALID_PROP
    }
    if (style.italic !== undefined && style.italic !== false) {
      return INVALID_PROP
    }
    runs.push({ length: run.length, start: run.start, style })
  }
  return runs
}

const PROP_NORMALIZERS: Record<
  string,
  (value: unknown) => NormalizedPropValue
> = {
  arcData: normalizeArcData,
  blendMode: normalizeEnum(BLEND_MODES),
  borderBottomWeight: normalizeNonNegativeNumber,
  borderLeftWeight: normalizeNonNegativeNumber,
  borderRightWeight: normalizeNonNegativeNumber,
  borderTopWeight: normalizeNonNegativeNumber,
  bottomLeftRadius: normalizeNonNegativeNumber,
  bottomRightRadius: normalizeNonNegativeNumber,
  clipsContent: normalizeBoolean,
  cornerRadius: normalizeNonNegativeNumber,
  cornerSmoothing: normalizeNonNegativeNumber,
  counterAxisAlign: normalizeEnum(LAYOUT_COUNTER_ALIGNS),
  counterAxisAlignContent: normalizeEnum(
    new Set<SceneNode["counterAxisAlignContent"]>(["AUTO", "SPACE_BETWEEN"])
  ),
  counterAxisSizing: normalizeEnum(LAYOUT_SIZING),
  counterAxisSpacing: normalizeNonNegativeNumber,
  dashPattern: normalizeNumberArray,
  effects: normalizeEffects,
  fills: normalizeFills,
  flipX: normalizeBoolean,
  flipY: normalizeBoolean,
  fontFamily: normalizeSupportedFontFamily,
  fontFeatures: (value) =>
    Array.isArray(value) ? structuredClone(value) : INVALID_PROP,
  fontSize: normalizeNonNegativeNumber,
  fontVariations: (value) =>
    Array.isArray(value) ? structuredClone(value) : INVALID_PROP,
  fontWeight: normalizeSupportedFontWeight,
  gridColumnGap: normalizeNonNegativeNumber,
  gridPosition: normalizeGridPosition,
  gridRowGap: normalizeNonNegativeNumber,
  gridTemplateColumns: normalizeGridTracks,
  gridTemplateRows: normalizeGridTracks,
  height: normalizeNonNegativeNumber,
  horizontalConstraint: normalizeEnum(CONSTRAINT_TYPES),
  independentCorners: normalizeBoolean,
  independentStrokeWeights: normalizeBoolean,
  isMask: normalizeBoolean,
  italic: normalizeSupportedItalic,
  itemReverseZIndex: normalizeBoolean,
  itemSpacing: normalizeNonNegativeNumber,
  layoutAlignSelf: normalizeEnum(LAYOUT_ALIGN_SELF),
  layoutDirection: normalizeEnum(LAYOUT_DIRECTIONS),
  layoutGrow: normalizeNonNegativeNumber,
  layoutMode: normalizeEnum(LAYOUT_MODES),
  layoutPositioning: normalizeEnum(
    new Set<SceneNode["layoutPositioning"]>(["AUTO", "ABSOLUTE"])
  ),
  layoutWrap: normalizeEnum(LAYOUT_WRAP),
  letterSpacing: normalizeFiniteNumber,
  lineHeight: normalizeNullableNonNegativeNumber,
  maskType: normalizeEnum(MASK_TYPES),
  maxHeight: normalizeNullableNonNegativeNumber,
  maxLines: normalizeNullableNonNegativeNumber,
  maxWidth: normalizeNullableNonNegativeNumber,
  minHeight: normalizeNullableNonNegativeNumber,
  minWidth: normalizeNullableNonNegativeNumber,
  name: normalizeString,
  opacity: (value) =>
    isFiniteNumber(value) && value >= 0 && value <= 1 ? value : INVALID_PROP,
  paddingBottom: normalizeNonNegativeNumber,
  paddingLeft: normalizeNonNegativeNumber,
  paddingRight: normalizeNonNegativeNumber,
  paddingTop: normalizeNonNegativeNumber,
  pointCount: normalizeIntegerInRange(3, 60),
  primaryAxisAlign: normalizeEnum(LAYOUT_ALIGNS),
  primaryAxisSizing: normalizeEnum(LAYOUT_SIZING),
  rotation: normalizeFiniteNumber,
  starInnerRadius: (value) =>
    isFiniteNumber(value) && value >= 0 && value <= 1 ? value : INVALID_PROP,
  strokeCap: normalizeEnum(STROKE_CAPS),
  strokeJoin: normalizeEnum(STROKE_JOINS),
  strokeMiterLimit: normalizePositiveNumber,
  strokes: normalizeStrokes,
  strokesIncludedInLayout: normalizeBoolean,
  styleRuns: normalizeStyleRuns,
  text: normalizeString,
  textAlignHorizontal: normalizeEnum(TEXT_ALIGN_HORIZONTAL),
  textAlignVertical: normalizeEnum(TEXT_ALIGN_VERTICAL),
  textAutoResize: normalizeEnum(TEXT_AUTO_RESIZE),
  textCase: normalizeEnum(TEXT_CASE),
  textDecoration: normalizeEnum(TEXT_DECORATION),
  textDirection: normalizeEnum(TEXT_DIRECTIONS),
  textTruncation: normalizeEnum(TEXT_TRUNCATION),
  topLeftRadius: normalizeNonNegativeNumber,
  topRightRadius: normalizeNonNegativeNumber,
  verticalConstraint: normalizeEnum(CONSTRAINT_TYPES),
  visible: normalizeBoolean,
  width: normalizeNonNegativeNumber,
  x: normalizeFiniteNumber,
  y: normalizeFiniteNumber,
}

type SetNodePropsParamsResult =
  | {
      ok: true
      ids: string[] | undefined
      props: Record<string, unknown>
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type CollectOperationsResult =
  | {
      ok: true
      operations: MutationOperation[]
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type ValidateNodePatchResult =
  | {
      ok: true
      operation: MutationOperation
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type ValidatePropsResult =
  | {
      ok: true
      changedKeys: string[]
      patch: NodePatch
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type BatchUpdateParamsResult =
  | {
      ok: true
      operations: BatchUpdateOperationInput[]
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type CreateNodeParamsResult =
  | {
      ok: true
      params: CreateNodeParams
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type DeleteNodeParamsResult =
  | {
      ok: true
      ids: string[]
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type RenderDesignParamsResult =
  | {
      ok: true
      params: RenderDesignParams
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

function ensureSetNodePropsParams(
  request: AgentBridgeRequest
): SetNodePropsParamsResult {
  if (!isRecord(request.params)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props requires a props object."
      ),
    }
  }

  const params = request.params as AgentBridgeParams
  const rawIds = params.ids
  const rawProps = params.props

  if (!isRecord(rawProps)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props requires a props object."
      ),
    }
  }

  const props = Object.entries(rawProps)
  if (props.length === 0) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props requires at least one property to update."
      ),
    }
  }

  const ids =
    rawIds === undefined
      ? undefined
      : rawIds === null || !Array.isArray(rawIds)
        ? "__invalid_ids__"
        : rawIds.every(
              (value): value is string =>
                typeof value === "string" && value.length > 0
            )
          ? rawIds
          : "__invalid_ids__"

  if (ids === "__invalid_ids__") {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props ids must be an array of non-empty strings."
      ),
    }
  }

  return {
    ok: true,
    ids,
    props: Object.fromEntries(props),
  }
}

function allowedPropsForNodeType(type: SceneNode["type"]) {
  return type === "TEXT" ? ALLOWED_TEXT_KEYS : ALLOWED_COMMON_KEYS
}

type NormalizeAllowedPropsResult =
  | {
      ok: true
      props: Record<string, unknown>
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

function normalizeAllowedProps(
  request: AgentBridgeRequest,
  nodeType: SceneNode["type"],
  props: Record<string, unknown>
): NormalizeAllowedPropsResult {
  const allowed = allowedPropsForNodeType(nodeType)
  const normalizedProps: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(props)) {
    if (!allowed.has(key)) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `Property ${key} is not allowed for node type ${nodeType}.`
        ),
      }
    }

    const normalize = PROP_NORMALIZERS[key]
    const normalized = normalize?.(value) ?? INVALID_PROP
    if (normalized === INVALID_PROP) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `Invalid value for property ${key}.`
        ),
      }
    }
    normalizedProps[key] = normalized
  }

  return { ok: true, props: normalizedProps }
}

function validateAllowedProps(
  request: AgentBridgeRequest,
  nodeType: SceneNode["type"],
  props: Record<string, unknown>
) {
  const result = normalizeAllowedProps(request, nodeType, props)
  return result.ok ? null : result.error
}

function isJsonEqual(left: unknown, right: unknown) {
  if (Object.is(left, right)) {
    return true
  }

  if (left == null || right == null) {
    return left === right
  }

  if (typeof left !== typeof right) {
    return false
  }

  if (typeof left !== "object") {
    return left === right
  }

  try {
    return JSON.stringify(left) === JSON.stringify(right)
  } catch {
    return false
  }
}

function validatePropsForNodeType(
  request: AgentBridgeRequest,
  node: SceneNode,
  props: Record<string, unknown>
): ValidatePropsResult {
  const propsResult = normalizeAllowedProps(request, node.type, props)
  if (!propsResult.ok) {
    return propsResult
  }

  const patch: NodePatch = {}
  const changedKeys: string[] = []
  const current = node as SceneNode & Record<string, unknown>
  for (const [key, value] of Object.entries(propsResult.props)) {
    if (!isJsonEqual(current[key], value)) {
      patch[key] = value
      changedKeys.push(key)
    }
  }

  return { changedKeys, ok: true, patch }
}

function validateNodePatch(
  editor: Editor,
  request: AgentBridgeRequest,
  nodeId: string,
  props: Record<string, unknown>
): ValidateNodePatchResult {
  const node = editor.graph.getNode(nodeId)
  if (!node) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "NODE_NOT_FOUND",
        `Node not found: ${nodeId}`
      ),
    }
  }

  const propsResult = validatePropsForNodeType(request, node, props)
  if (!propsResult.ok) {
    return propsResult
  }

  return {
    ok: true,
    operation: {
      changedKeys: propsResult.changedKeys,
      id: nodeId,
      patch: propsResult.patch,
    },
  }
}

function finiteNumberOrDefault(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

function positiveNumberOrDefault(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback
}

function renderDesignDefaultDimensions(type: RenderDesignNodeType) {
  return type === "TEXT"
    ? { height: 40, width: 160 }
    : { height: 100, width: 100 }
}

function validateRenderDesignProps(
  request: AgentBridgeRequest,
  props: Record<string, unknown>
) {
  for (const key of ["width", "height"] as const) {
    if (props[key] !== undefined && (props[key] as number) <= 0) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `render_design props.${key} must be greater than 0.`
      )
    }
  }

  return null
}

function normalizeRenderDesignNode(
  request: AgentBridgeRequest,
  rawNode: unknown,
  depth: number,
  state: { count: number }
): RenderDesignNode | AgentBridgeResponse {
  if (!isRecord(rawNode)) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      "render_design root and children must be objects."
    )
  }

  if (depth > MAX_RENDER_DESIGN_DEPTH) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      `render_design supports a maximum depth of ${MAX_RENDER_DESIGN_DEPTH}.`
    )
  }

  state.count += 1
  if (state.count > MAX_RENDER_DESIGN_NODES) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      `render_design supports a maximum of ${MAX_RENDER_DESIGN_NODES} nodes.`
    )
  }

  if (
    typeof rawNode.type !== "string" ||
    !RENDER_DESIGN_NODE_TYPES.has(rawNode.type as RenderDesignNodeType)
  ) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      "render_design type must be one of FRAME, GROUP, SECTION, RECTANGLE, ELLIPSE, LINE, POLYGON, STAR, or TEXT."
    )
  }

  const type = rawNode.type as RenderDesignNodeType
  const props =
    rawNode.props === undefined
      ? {}
      : isRecord(rawNode.props)
        ? { ...rawNode.props }
        : null

  if (!props) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      "render_design props must be an object when provided."
    )
  }

  const propsResult = normalizeAllowedProps(
    request,
    type as SceneNode["type"],
    props
  )
  if (!propsResult.ok) {
    return propsResult.error
  }

  const propsError = validateRenderDesignProps(request, propsResult.props)
  if (propsError) {
    return propsError
  }

  for (const [key, value] of [
    ["x", rawNode.x],
    ["y", rawNode.y],
    ["width", rawNode.width],
    ["height", rawNode.height],
  ] as const) {
    if (
      value !== undefined &&
      (typeof value !== "number" || !Number.isFinite(value))
    ) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `render_design ${key} must be a finite number.`
      )
    }
  }

  for (const [key, value] of [
    ["width", rawNode.width],
    ["height", rawNode.height],
  ] as const) {
    if (value !== undefined && typeof value === "number" && value <= 0) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `render_design ${key} must be greater than 0.`
      )
    }
  }

  const rawChildren = rawNode.children
  if (rawChildren !== undefined && !Array.isArray(rawChildren)) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      "render_design children must be an array when provided."
    )
  }

  if (rawChildren !== undefined && !RENDER_DESIGN_CONTAINER_TYPES.has(type)) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      `Node type ${type} cannot contain children in render_design.`
    )
  }

  const children: RenderDesignNode[] = []
  for (const child of rawChildren ?? []) {
    const normalized = normalizeRenderDesignNode(
      request,
      child,
      depth + 1,
      state
    )
    if ("ok" in normalized) {
      return normalized
    }
    children.push(normalized)
  }

  const defaults = renderDesignDefaultDimensions(type)
  return {
    children,
    height: positiveNumberOrDefault(rawNode.height, defaults.height),
    props: propsResult.props,
    type,
    width: positiveNumberOrDefault(rawNode.width, defaults.width),
    x: finiteNumberOrDefault(rawNode.x, 0),
    y: finiteNumberOrDefault(rawNode.y, 0),
  }
}

function ensureRenderDesignParams(
  editor: Editor,
  request: AgentBridgeRequest
): RenderDesignParamsResult {
  if (!isRecord(request.params)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "render_design requires a root node."
      ),
    }
  }

  const parentId =
    request.params.parentId === undefined
      ? editor.state.currentPageId
      : typeof request.params.parentId === "string" &&
          request.params.parentId.length > 0
        ? request.params.parentId
        : null

  if (!parentId) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "render_design parentId must be a non-empty string when provided."
      ),
    }
  }

  const parent = editor.graph.getNode(parentId)
  if (!parent) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "NODE_NOT_FOUND",
        `Parent node not found: ${parentId}`
      ),
    }
  }

  if (!CREATE_PARENT_TYPES.has(parent.type)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `Parent node ${parentId} cannot contain rendered nodes.`
      ),
    }
  }

  if (parent.locked) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "LOCKED_NODE",
        `Parent node is locked: ${parentId}`
      ),
    }
  }

  const root = normalizeRenderDesignNode(request, request.params.root, 1, {
    count: 0,
  })
  if ("ok" in root) {
    return { ok: false, error: root }
  }

  const placement = request.params.placement ?? "explicit"
  if (placement !== "append-right" && placement !== "explicit") {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "render_design placement must be append-right or explicit."
      ),
    }
  }

  if (placement === "append-right") {
    const frameRightEdges = parent.childIds.flatMap((childId) => {
      const child = editor.graph.getNode(childId)
      return child?.type === "FRAME" ? [child.x + child.width] : []
    })
    root.x = frameRightEdges.length > 0 ? Math.max(...frameRightEdges) + 120 : 0
    root.y = 0
  }

  return { ok: true, params: { parentId, placement, root } }
}

function validateExpectedSceneVersion(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse | null {
  if (
    !isRecord(request.params) ||
    !("expectedSceneVersion" in request.params)
  ) {
    return null
  }

  const expectedSceneVersion = request.params.expectedSceneVersion
  if (
    typeof expectedSceneVersion !== "number" ||
    !Number.isInteger(expectedSceneVersion) ||
    expectedSceneVersion < 0
  ) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      "expectedSceneVersion must be a non-negative integer."
    )
  }

  if (expectedSceneVersion !== editor.state.sceneVersion) {
    return createAgentBridgeErrorResponse(
      request.id,
      "SCENE_VERSION_CONFLICT",
      `Canvas changed before this mutation (expected version ${expectedSceneVersion}, current version ${editor.state.sceneVersion}). Read the live scene and retry with the current version.`
    )
  }

  return null
}

function solidBlackFill() {
  return {
    type: "SOLID" as const,
    color: structuredClone(BLACK),
    opacity: 1,
    visible: true,
  }
}

function renderDesignNodeOverrides(node: RenderDesignNode): Partial<SceneNode> {
  const geometry = {
    height: node.height,
    width: node.width,
    x: node.x,
    y: node.y,
  }

  switch (node.type) {
    case "FRAME":
      return {
        ...geometry,
        fills: [structuredClone(DEFAULT_FRAME_FILL)],
        ...node.props,
      } as Partial<SceneNode>
    case "SECTION":
      return {
        ...geometry,
        cornerRadius: 5,
        fills: [structuredClone(SECTION_DEFAULT_FILL)],
        strokes: [structuredClone(SECTION_DEFAULT_STROKE)],
        ...node.props,
      } as Partial<SceneNode>
    case "GROUP":
      return {
        ...geometry,
        ...node.props,
      } as Partial<SceneNode>
    case "TEXT":
      return {
        ...geometry,
        fills: [solidBlackFill()],
        ...node.props,
      } as Partial<SceneNode>
    case "POLYGON":
      return {
        ...geometry,
        fills: [structuredClone(DEFAULT_SHAPE_FILL)],
        pointCount: 3,
        ...node.props,
      } as Partial<SceneNode>
    case "STAR":
      return {
        ...geometry,
        fills: [structuredClone(DEFAULT_SHAPE_FILL)],
        pointCount: 5,
        starInnerRadius: 0.38,
        ...node.props,
      } as Partial<SceneNode>
    case "LINE":
      return {
        ...geometry,
        fills: [solidBlackFill()],
        ...node.props,
      } as Partial<SceneNode>
    case "ELLIPSE":
    case "RECTANGLE":
      return {
        ...geometry,
        fills: [structuredClone(DEFAULT_SHAPE_FILL)],
        ...node.props,
      } as Partial<SceneNode>
  }
}

function createRenderDesignSubtree(
  editor: Editor,
  parentId: string,
  node: RenderDesignNode,
  createdNodeIds: string[]
) {
  const created = editor.graph.createNode(
    node.type as NodeType,
    parentId,
    renderDesignNodeOverrides(node)
  )
  createdNodeIds.push(created.id)

  for (const child of node.children) {
    createRenderDesignSubtree(editor, created.id, child, createdNodeIds)
  }

  return created.id
}

function ensureCreateNodeParams(
  editor: Editor,
  request: AgentBridgeRequest
): CreateNodeParamsResult {
  if (!isRecord(request.params)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "create_node requires a type."
      ),
    }
  }

  const params = request.params
  if (
    typeof params.type !== "string" ||
    !CREATE_NODE_TYPES.has(params.type as CreateNodeType)
  ) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "create_node type must be one of FRAME, RECTANGLE, ELLIPSE, LINE, POLYGON, STAR, or TEXT."
      ),
    }
  }

  const parentId =
    params.parentId === undefined
      ? editor.state.currentPageId
      : typeof params.parentId === "string" && params.parentId.length > 0
        ? params.parentId
        : null

  if (!parentId) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "create_node parentId must be a non-empty string when provided."
      ),
    }
  }

  const parent = editor.graph.getNode(parentId)
  if (!parent) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "NODE_NOT_FOUND",
        `Parent node not found: ${parentId}`
      ),
    }
  }

  if (!CREATE_PARENT_TYPES.has(parent.type)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `Parent node ${parentId} cannot contain created nodes.`
      ),
    }
  }

  if (parent.locked) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "LOCKED_NODE",
        `Parent node is locked: ${parentId}`
      ),
    }
  }

  for (const [key, value] of [
    ["x", params.x],
    ["y", params.y],
    ["width", params.width],
    ["height", params.height],
  ] as const) {
    if (
      value !== undefined &&
      (typeof value !== "number" || !Number.isFinite(value))
    ) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `create_node ${key} must be a finite number.`
        ),
      }
    }
  }

  for (const [key, value] of [
    ["width", params.width],
    ["height", params.height],
  ] as const) {
    if (value !== undefined && typeof value === "number" && value <= 0) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `create_node ${key} must be greater than 0.`
        ),
      }
    }
  }

  if (params.props !== undefined && !isRecord(params.props)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "create_node props must be an object when provided."
      ),
    }
  }

  const type = params.type as CreateNodeType
  const defaultWidth = type === "TEXT" ? 160 : 100
  const defaultHeight = type === "TEXT" ? 40 : 100

  return {
    ok: true,
    params: {
      height: positiveNumberOrDefault(params.height, defaultHeight),
      parentId,
      props: params.props ? { ...params.props } : {},
      type,
      width: positiveNumberOrDefault(params.width, defaultWidth),
      x: finiteNumberOrDefault(params.x, 0),
      y: finiteNumberOrDefault(params.y, 0),
    },
  }
}

function ensureDeleteNodeParams(
  request: AgentBridgeRequest
): DeleteNodeParamsResult {
  if (!isRecord(request.params) || !Array.isArray(request.params.ids)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "delete_node requires a non-empty ids array."
      ),
    }
  }

  const ids = request.params.ids
  if (
    ids.length === 0 ||
    ids.some((id) => typeof id !== "string" || id.length === 0)
  ) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "delete_node ids must be a non-empty array of non-empty strings."
      ),
    }
  }

  const uniqueIds: string[] = []
  const seenIds = new Set<string>()
  for (const id of ids) {
    if (seenIds.has(id)) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `delete_node ids contains duplicate node id ${id}.`
        ),
      }
    }
    seenIds.add(id)
    uniqueIds.push(id)
  }

  return { ids: uniqueIds, ok: true }
}

function serializeMutationNode(node: SceneNode) {
  return {
    childIds: [...node.childIds],
    height: node.height,
    id: node.id,
    locked: node.locked,
    name: node.name,
    parentId: node.parentId,
    type: node.type,
    visible: node.visible,
    width: node.width,
    x: node.x,
    y: node.y,
  }
}

function snapshotSubtree(editor: Editor, rootId: string) {
  const snapshots = new Map<string, SceneNode>()
  const walk = (id: string) => {
    const node = editor.graph.getNode(id)
    if (!node) {
      return
    }

    snapshots.set(id, structuredClone(node))
    for (const childId of node.childIds) {
      walk(childId)
    }
  }

  walk(rootId)
  return snapshots
}

function restoreSubtree(
  editor: Editor,
  snapshot: SceneNode,
  parentId: string,
  snapshots: Map<string, SceneNode>,
  parentIndex?: number
) {
  const { childIds, ...rest } = snapshot
  editor.graph.createNode(snapshot.type, parentId, {
    ...rest,
    id: snapshot.id,
  })

  if (parentIndex !== undefined) {
    editor.graph.insertChildAt(snapshot.id, parentId, parentIndex)
  }

  for (const childId of childIds) {
    const child = snapshots.get(childId)
    if (child) {
      restoreSubtree(editor, child, snapshot.id, snapshots)
    }
  }
}

function restoreDeletedEntries(
  editor: Editor,
  entries: DeletedNodeEntry[],
  selection: Set<string>
) {
  for (const entry of [...entries].sort(
    (left, right) => left.parentIndex - right.parentIndex
  )) {
    const snapshot = entry.snapshots.get(entry.id)
    if (snapshot && !editor.graph.getNode(entry.id)) {
      restoreSubtree(
        editor,
        snapshot,
        entry.parentId,
        entry.snapshots,
        entry.parentIndex
      )
    }
  }

  editor.select([...selection])
}

function collectOperations(
  editor: Editor,
  request: AgentBridgeRequest
): CollectOperationsResult {
  const paramsResult = ensureSetNodePropsParams(request)
  if (!paramsResult.ok) {
    return paramsResult
  }

  const { ids, props } = paramsResult
  const effectiveIds = ids ?? [...editor.state.selectedIds]

  if (effectiveIds.length === 0) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "set_node_props requires a target node id or a non-empty selection."
      ),
    }
  }

  const operations: MutationOperation[] = []
  const seenIds = new Set<string>()

  for (const nodeId of effectiveIds) {
    if (seenIds.has(nodeId)) {
      continue
    }

    seenIds.add(nodeId)

    const operationResult = validateNodePatch(editor, request, nodeId, props)
    if (!operationResult.ok) {
      return operationResult
    }

    if (operationResult.operation.changedKeys.length > 0) {
      operations.push(operationResult.operation)
    }
  }

  return { operations, ok: true }
}

function ensureBatchUpdateParams(
  request: AgentBridgeRequest
): BatchUpdateParamsResult {
  if (!isRecord(request.params)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "batch_update requires an operations array."
      ),
    }
  }

  const rawOperations = request.params.operations
  if (!Array.isArray(rawOperations) || rawOperations.length === 0) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "batch_update requires a non-empty operations array."
      ),
    }
  }

  const operations: BatchUpdateOperationInput[] = []
  const seenIds = new Set<string>()

  for (const [index, rawOperation] of rawOperations.entries()) {
    if (!isRecord(rawOperation)) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `batch_update operation ${index} must be an object.`
        ),
      }
    }

    const { id, props } = rawOperation
    if (typeof id !== "string" || id.length === 0) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `batch_update operation ${index} requires a non-empty string id.`
        ),
      }
    }

    if (seenIds.has(id)) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `batch_update operation ${index} duplicates node id ${id}.`
        ),
      }
    }
    seenIds.add(id)

    if (!isRecord(props) || Object.keys(props).length === 0) {
      return {
        ok: false,
        error: createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `batch_update operation ${index} requires a non-empty props object.`
        ),
      }
    }

    operations.push({ id, props })
  }

  return { ok: true, operations }
}

export function handleAgentCreateNode(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const paramsResult = ensureCreateNodeParams(editor, request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const params = paramsResult.params
  const propsError = validateAllowedProps(
    request,
    params.type as SceneNode["type"],
    params.props
  )
  if (propsError) {
    return propsError
  }

  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion
  const beforeSelection = new Set(editor.state.selectedIds)
  let createdNodeId = ""

  editor.undo.runBatch("Agent create_node", () => {
    createdNodeId = editor.createShape(
      params.type,
      params.x,
      params.y,
      params.width,
      params.height,
      params.parentId
    )

    const node = editor.graph.getNode(createdNodeId)
    if (node && Object.keys(params.props).length > 0) {
      const propsResult = validatePropsForNodeType(request, node, params.props)
      if (!propsResult.ok) {
        throw new Error(
          propsResult.error.ok
            ? "Invalid create_node props."
            : propsResult.error.error.message
        )
      }

      if (propsResult.changedKeys.length > 0) {
        editor.updateNodeWithUndo(
          createdNodeId,
          propsResult.patch as Partial<SceneNode>,
          "Agent create_node"
        )
      }
    }

    editor.pushUndoEntry({
      label: "Agent create_node selection",
      forward: () => {
        editor.select([createdNodeId])
      },
      inverse: () => {
        editor.select([...beforeSelection])
      },
    })
  })

  editor.select([createdNodeId])
  editor.requestRender()
  focusAgentSelection(editor)

  const node = editor.graph.getNode(createdNodeId)
  return createAgentBridgeSuccessResponse(request.id, {
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
    createdNodeId,
    node: node ? serializeMutationNode(node) : null,
    parentId: params.parentId,
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    selectedIds: [...editor.state.selectedIds],
    success: true,
  })
}

export function handleAgentRenderDesign(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const paramsResult = ensureRenderDesignParams(editor, request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const params = paramsResult.params
  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion
  const beforeSelection = new Set(editor.state.selectedIds)
  const parent = editor.graph.getNode(params.parentId)
  const parentIndex = parent?.childIds.length ?? 0
  const createdNodeIds: string[] = []

  let rootNodeId = ""
  try {
    rootNodeId = createRenderDesignSubtree(
      editor,
      params.parentId,
      params.root,
      createdNodeIds
    )

    const snapshots = snapshotSubtree(editor, rootNodeId)
    const rootSnapshot = snapshots.get(rootNodeId)
    if (!rootSnapshot) {
      throw new Error("Failed to snapshot generated render_design subtree.")
    }

    editor.select([rootNodeId])
    editor.pushUndoEntry({
      label: "Agent render_design",
      forward: () => {
        if (!editor.graph.getNode(rootNodeId)) {
          restoreSubtree(
            editor,
            rootSnapshot,
            params.parentId,
            snapshots,
            parentIndex
          )
        }
        editor.select([rootNodeId])
      },
      inverse: () => {
        if (editor.graph.getNode(rootNodeId)) {
          editor.graph.deleteNode(rootNodeId)
        }
        editor.select([...beforeSelection])
      },
    })
    editor.requestRender()
  } catch (error) {
    for (const id of [...createdNodeIds].reverse()) {
      if (editor.graph.getNode(id)) {
        editor.graph.deleteNode(id)
      }
    }
    editor.select([...beforeSelection])
    editor.requestRender()

    return createAgentBridgeErrorResponse(
      request.id,
      "RENDER_FAILED",
      error instanceof Error ? error.message : String(error)
    )
  }

  focusAgentSelection(editor)

  return createAgentBridgeSuccessResponse(request.id, {
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
    createdNodeIds,
    nodeCount: createdNodeIds.length,
    parentId: params.parentId,
    rootNodeId,
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    selectedIds: [...editor.state.selectedIds],
    success: true,
  })
}

export function handleAgentDeleteNode(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const paramsResult = ensureDeleteNodeParams(request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const skippedLockedNodeIds: string[] = []
  const deleteIds: string[] = []

  for (const id of paramsResult.ids) {
    const node = editor.graph.getNode(id)
    if (!node) {
      return createAgentBridgeErrorResponse(
        request.id,
        "NODE_NOT_FOUND",
        `Node not found: ${id}`
      )
    }

    if (id === editor.graph.rootId || node.type === "CANVAS") {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `delete_node cannot delete root or page node: ${id}`
      )
    }

    if (node.locked) {
      skippedLockedNodeIds.push(id)
      continue
    }

    deleteIds.push(id)
  }

  for (const id of deleteIds) {
    for (const otherId of deleteIds) {
      if (id !== otherId && editor.graph.isDescendant(otherId, id)) {
        return createAgentBridgeErrorResponse(
          request.id,
          "INVALID_REQUEST",
          `delete_node cannot target both ancestor ${id} and descendant ${otherId}.`
        )
      }
    }
  }

  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion
  const beforeSelection = new Set(editor.state.selectedIds)

  if (deleteIds.length === 0) {
    return createAgentBridgeSuccessResponse(request.id, {
      canUndoAfter: editor.undo.canUndo,
      canUndoBefore: beforeCanUndo,
      deletedNodeIds: [],
      sceneVersionAfter: editor.state.sceneVersion,
      sceneVersionBefore: beforeSceneVersion,
      skippedLockedNodeIds,
      success: true,
    })
  }

  const entries: DeletedNodeEntry[] = []
  const deletedSubtreeIds = new Set<string>()

  for (const id of deleteIds) {
    const node = editor.graph.getNode(id)
    const parentId = node?.parentId
    const parent = parentId ? editor.graph.getNode(parentId) : null
    if (!node || !parentId || !parent) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `delete_node cannot delete node without a valid parent: ${id}`
      )
    }

    const snapshots = snapshotSubtree(editor, id)
    for (const snapshotId of snapshots.keys()) {
      deletedSubtreeIds.add(snapshotId)
    }

    entries.push({
      id,
      parentId,
      parentIndex: parent.childIds.indexOf(id),
      snapshots,
    })
  }

  const afterSelection = new Set(
    [...beforeSelection].filter((id) => !deletedSubtreeIds.has(id))
  )

  for (const id of [...deleteIds].reverse()) {
    editor.graph.deleteNode(id)
  }
  editor.select([...afterSelection])

  editor.pushUndoEntry({
    label: "Agent delete_node",
    forward: () => {
      for (const id of [...deleteIds].reverse()) {
        editor.graph.deleteNode(id)
      }
      editor.select([...afterSelection])
    },
    inverse: () => {
      restoreDeletedEntries(editor, entries, beforeSelection)
    },
  })
  editor.requestRender()

  return createAgentBridgeSuccessResponse(request.id, {
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
    deletedNodeIds: deleteIds,
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    skippedLockedNodeIds,
    success: true,
  })
}

export function handleAgentBatchUpdate(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const paramsResult = ensureBatchUpdateParams(request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const operationResults: BatchUpdateOperationResult[] = []
  const operationsToApply: MutationOperation[] = []

  for (const [index, input] of paramsResult.operations.entries()) {
    const operationResult = validateNodePatch(
      editor,
      request,
      input.id,
      input.props
    )
    if (!operationResult.ok) {
      return operationResult.error
    }

    const { operation } = operationResult
    operationResults.push({
      changed: operation.changedKeys.length > 0,
      changedKeys: operation.changedKeys,
      id: operation.id,
      index,
    })

    if (operation.changedKeys.length > 0) {
      operationsToApply.push(operation)
    }
  }

  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion

  if (operationsToApply.length > 0) {
    editor.undo.runBatch("Agent batch_update", () => {
      for (const op of operationsToApply) {
        editor.updateNodeWithUndo(
          op.id,
          op.patch as Partial<SceneNode>,
          "Agent batch_update"
        )
      }
    })
  }

  return createAgentBridgeSuccessResponse(request.id, {
    changedNodeIds: operationsToApply.map((op) => op.id),
    operationResults,
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    success: true,
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
  })
}

export function handleAgentSetNodeProps(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  const paramsResult = collectOperations(editor, request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion
  const beforeChanged = paramsResult.operations.length

  if (beforeChanged > 0) {
    editor.undo.runBatch("Agent set_node_props", () => {
      for (const op of paramsResult.operations) {
        editor.updateNodeWithUndo(
          op.id,
          op.patch as Partial<SceneNode>,
          "Agent set_node_props"
        )
      }
    })
  }

  return createAgentBridgeSuccessResponse(request.id, {
    changedNodeIds: paramsResult.operations.map((op) => op.id),
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    success: true,
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
  })
}

export const CREATIVE_CORE_TOOL_NAMES = [
  "render",
  "set_fill",
  "set_stroke",
  "set_text",
  "set_text_properties",
  "set_font",
  "set_text_resize",
  "set_blend",
  "set_effects",
  "set_image_fill",
  "import_svg",
  "insert_icon",
  "fetch_icons",
  "search_icons",
  "list_fonts",
  "list_available_fonts",
  "export_image",
  "analyze_colors",
  "analyze_typography",
  "analyze_spacing",
] as const

type CreativeCoreToolName = (typeof CREATIVE_CORE_TOOL_NAMES)[number]

const CREATIVE_CORE_TOOL_NAME_SET = new Set<string>(CREATIVE_CORE_TOOL_NAMES)
const CREATIVE_CORE_TOOLS = new Map<string, ToolDef>(
  ALL_TOOLS.filter((tool) => CREATIVE_CORE_TOOL_NAME_SET.has(tool.name)).map(
    (tool) => [tool.name, tool]
  )
)

type CoreToolParamsResult =
  | {
      ok: true
      args: Record<string, unknown>
      tool: ToolDef
      toolName: CreativeCoreToolName
    }
  | {
      ok: false
      error: AgentBridgeResponse
    }

type ExportRenderer = {
  ck: CanvasKit
  renderer: SkiaRenderer
}

let fallbackExportRendererPromise: Promise<ExportRenderer> | null = null

function getFallbackExportRenderer(): Promise<ExportRenderer> {
  fallbackExportRendererPromise ??= (async () => {
    const ck = await getCanvasKit()
    const surface = ck.MakeSurface(1, 1)
    if (!surface) {
      throw new Error("Failed to create CanvasKit export surface")
    }

    const renderer = new SkiaRenderer(ck, surface)
    renderer.viewportWidth = 1
    renderer.viewportHeight = 1
    renderer.dpr = 1
    await renderer.loadFonts()
    return { ck, renderer }
  })().catch((error) => {
    fallbackExportRendererPromise = null
    throw error
  })

  return fallbackExportRendererPromise
}

function validateToolParam(value: unknown, param: ParamDef) {
  if (value === undefined) {
    return !param.required
  }

  if (param.type === "string" || param.type === "color") {
    if (typeof value !== "string") {
      return false
    }
    return !param.enum || param.enum.includes(value)
  }

  if (param.type === "number") {
    return (
      typeof value === "number" &&
      Number.isFinite(value) &&
      (param.min === undefined || value >= param.min) &&
      (param.max === undefined || value <= param.max)
    )
  }

  if (param.type === "boolean") {
    return typeof value === "boolean"
  }

  if (param.type === "string[]") {
    return (
      Array.isArray(value) &&
      value.every((item) => typeof item === "string" && item.length > 0)
    )
  }

  return false
}

function validateCoreToolArgs(
  request: AgentBridgeRequest,
  tool: ToolDef,
  args: Record<string, unknown>
): AgentBridgeResponse | null {
  for (const key of Object.keys(args)) {
    if (!tool.params[key]) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `${tool.name} does not accept parameter ${key}.`
      )
    }
  }

  for (const [key, param] of Object.entries(tool.params)) {
    if (!validateToolParam(args[key], param)) {
      return createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `Invalid value for ${tool.name}.${key}.`
      )
    }
  }

  return null
}

function supportedFontErrorMessage(kind: "family" | "style" | "weight") {
  if (kind === "family") {
    return `Unsupported font family. Supported fonts: ${SUPPORTED_AGENT_FONT_FAMILIES.join(", ")}.`
  }
  if (kind === "style") {
    return `Unsupported font style. Supported styles: ${SUPPORTED_AGENT_FONT_STYLES.join(", ")}.`
  }
  return `Unsupported font weight. Supported weights: ${SUPPORTED_AGENT_FONT_WEIGHTS.join(", ")}.`
}

function validateSupportedCoreFontArgs(
  request: AgentBridgeRequest,
  toolName: CreativeCoreToolName,
  args: Record<string, unknown>
) {
  if (toolName !== "set_font") return null

  if (
    args.family !== undefined &&
    (typeof args.family !== "string" ||
      !isSupportedAgentFontFamily(args.family))
  ) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      supportedFontErrorMessage("family")
    )
  }
  if (
    args.style !== undefined &&
    (typeof args.style !== "string" || !isSupportedAgentFontStyle(args.style))
  ) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      supportedFontErrorMessage("style")
    )
  }
  return null
}

function ensureCoreToolParams(
  request: AgentBridgeRequest
): CoreToolParamsResult {
  if (!isRecord(request.params)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "core_tool requires a toolName and optional args object."
      ),
    }
  }

  const toolName = request.params.toolName
  if (
    typeof toolName !== "string" ||
    !CREATIVE_CORE_TOOL_NAME_SET.has(toolName)
  ) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        `core_tool toolName must be one of ${CREATIVE_CORE_TOOL_NAMES.join(", ")}.`
      ),
    }
  }

  const tool = CREATIVE_CORE_TOOLS.get(toolName)
  if (!tool) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "METHOD_NOT_FOUND",
        `Core tool is not available in this runtime: ${toolName}.`
      ),
    }
  }

  const rawArgs = request.params.args
  if (rawArgs !== undefined && !isRecord(rawArgs)) {
    return {
      ok: false,
      error: createAgentBridgeErrorResponse(
        request.id,
        "INVALID_REQUEST",
        "core_tool args must be an object when provided."
      ),
    }
  }

  const args = rawArgs ? { ...rawArgs } : {}
  const argsError = validateCoreToolArgs(request, tool, args)
  if (argsError) {
    return { ok: false, error: argsError }
  }
  const fontArgsError = validateSupportedCoreFontArgs(
    request,
    toolName as CreativeCoreToolName,
    args
  )
  if (fontArgsError) {
    return { ok: false, error: fontArgsError }
  }

  return {
    args,
    ok: true,
    tool,
    toolName: toolName as CreativeCoreToolName,
  }
}

export function resolveAgentExportPageId(
  editor: Editor,
  nodeIds: string[],
  fallbackPageId: string
) {
  const exportPageIds = new Set<string>()
  for (const nodeId of nodeIds) {
    let node = editor.graph.getNode(nodeId)
    if (!node) {
      throw new Error(`Cannot export missing node: ${nodeId}`)
    }

    const visitedNodeIds = new Set<string>()
    while (node.type !== "CANVAS") {
      if (!node.parentId || visitedNodeIds.has(node.id)) {
        throw new Error(`Cannot resolve the page for export node: ${nodeId}`)
      }
      visitedNodeIds.add(node.id)

      const parent = editor.graph.getNode(node.parentId)
      if (!parent) {
        throw new Error(`Cannot resolve the page for export node: ${nodeId}`)
      }
      node = parent
    }
    exportPageIds.add(node.id)
  }

  if (exportPageIds.size > 1) {
    throw new Error("Export nodes must belong to the same page")
  }

  return (
    (exportPageIds.values().next().value as string | undefined) ??
    fallbackPageId
  )
}

function createFigmaApi(editor: Editor) {
  const figma = new FigmaAPI(editor.graph)
  figma.setRenderer(editor.renderer)

  const currentPage = editor.graph.getNode(editor.state.currentPageId)
  if (currentPage) {
    figma.currentPage = figma.wrapNode(currentPage.id)
  }

  figma.currentPage.selection = [...editor.state.selectedIds]
    .map((id) => (editor.graph.getNode(id) ? figma.wrapNode(id) : null))
    .filter((node): node is NonNullable<typeof node> => Boolean(node))

  figma.exportImage = async (nodeIds, options) => {
    const pageId = resolveAgentExportPageId(
      editor,
      nodeIds,
      figma.currentPageId
    )
    const activeRenderer = editor.renderer
    const exportRenderer = activeRenderer
      ? { ck: activeRenderer.ck, renderer: activeRenderer }
      : await getFallbackExportRenderer()
    const { ck, renderer } = exportRenderer

    renderer.invalidateAllPictures()
    const restoreTextMeasurer = await renderer.prepareForExport(
      editor.graph,
      pageId,
      nodeIds
    )
    try {
      return renderNodesToImage(ck, renderer, editor.graph, pageId, nodeIds, {
        format: options.format ?? ("PNG" as RasterExportFormat),
        quality: options.quality,
        scale: options.scale ?? 1,
        trimTransparent: false,
      })
    } finally {
      restoreTextMeasurer()
    }
  }

  return figma
}

function toJsonSafe(value: unknown): unknown {
  if (value instanceof Uint8Array) {
    return { byteLength: value.length }
  }

  try {
    return JSON.parse(JSON.stringify(value)) as unknown
  } catch {
    return String(value)
  }
}

function coreToolError(result: unknown) {
  if (!isRecord(result) || result.error === undefined) {
    return null
  }
  return typeof result.error === "string"
    ? result.error
    : JSON.stringify(result.error)
}

function restoreCoreToolSnapshot(
  editor: Editor,
  snapshot: ReturnType<Editor["snapshotPage"]>,
  selection: Set<string>
) {
  editor.restorePageFromSnapshot(snapshot)
  editor.select([...selection])
  editor.requestRender()
}

export async function handleAgentCoreTool(
  editor: Editor,
  request: AgentBridgeRequest
): Promise<AgentBridgeResponse> {
  const paramsResult = ensureCoreToolParams(request)
  if (!paramsResult.ok) {
    return paramsResult.error
  }

  const { args, tool, toolName } = paramsResult
  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion
  const beforeSelection = new Set(editor.state.selectedIds)
  const beforeSnapshot = tool.mutates ? editor.snapshotPage() : null
  const figma = createFigmaApi(editor)

  if (toolName === "list_available_fonts") {
    const query =
      typeof args.family === "string" ? args.family.toLowerCase() : ""
    const fonts = SUPPORTED_AGENT_FONT_FAMILIES.filter((family) =>
      family.toLowerCase().includes(query)
    )
    return createAgentBridgeSuccessResponse(request.id, {
      canUndoAfter: beforeCanUndo,
      canUndoBefore: beforeCanUndo,
      mutates: false,
      result: {
        count: fonts.length,
        fonts,
      },
      sceneVersionAfter: beforeSceneVersion,
      sceneVersionBefore: beforeSceneVersion,
      success: true,
      toolName,
    })
  }

  let rawResult: unknown
  try {
    rawResult = await Promise.resolve(tool.execute(figma, args))
  } catch (error) {
    if (beforeSnapshot) {
      restoreCoreToolSnapshot(editor, beforeSnapshot, beforeSelection)
    }
    return createAgentBridgeErrorResponse(
      request.id,
      "CORE_TOOL_FAILED",
      error instanceof Error ? error.message : String(error)
    )
  }

  const resultError = coreToolError(rawResult)
  if (resultError) {
    if (beforeSnapshot) {
      restoreCoreToolSnapshot(editor, beforeSnapshot, beforeSelection)
    }
    return createAgentBridgeErrorResponse(
      request.id,
      "CORE_TOOL_FAILED",
      resultError
    )
  }

  const afterSelection = new Set(editor.state.selectedIds)
  if (tool.mutates && beforeSnapshot) {
    const afterSnapshot = editor.snapshotPage()
    editor.pushUndoEntry({
      label: `Agent ${toolName}`,
      forward: () => {
        restoreCoreToolSnapshot(editor, afterSnapshot, afterSelection)
      },
      inverse: () => {
        restoreCoreToolSnapshot(editor, beforeSnapshot, beforeSelection)
      },
    })
    editor.requestRender()
  }

  return createAgentBridgeSuccessResponse(request.id, {
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
    mutates: Boolean(tool.mutates),
    result: toJsonSafe(rawResult),
    sceneVersionAfter: editor.state.sceneVersion,
    sceneVersionBefore: beforeSceneVersion,
    success: true,
    toolName,
  })
}

const MAX_ASSET_CONTENT_BYTES = 4 * 1024 * 1024
const MAX_VECTOR_ASSET_BYTES = 1024 * 1024
const MAX_VECTOR_PATHS = 120

function isWebp(bytes: Uint8Array) {
  if (bytes.byteLength < 12) return false
  return (
    new TextDecoder("ascii").decode(bytes.subarray(0, 4)) === "RIFF" &&
    new TextDecoder("ascii").decode(bytes.subarray(8, 12)) === "WEBP"
  )
}

async function verifyImageDecodes(bytes: Uint8Array) {
  if (typeof createImageBitmap !== "function") {
    return
  }

  const imageBuffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(imageBuffer).set(bytes)
  const bitmap = await createImageBitmap(
    new Blob([imageBuffer], { type: "image/webp" })
  )
  try {
    if (bitmap.width <= 0 || bitmap.height <= 0) {
      throw new Error("The asset image has invalid dimensions.")
    }
  } finally {
    bitmap.close()
  }
}

export async function handleAgentSetImageFillFromAsset(
  editor: Editor,
  request: AgentBridgeRequest
): Promise<AgentBridgeResponse> {
  const parsed = SetImageFillFromAssetInputSchema.safeParse(request.params)
  if (!parsed.success) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      "set_image_fill_from_asset requires a valid node ID and Designer asset ID."
    )
  }
  const { asset_id: assetId, id, scale_mode: scaleMode } = parsed.data
  let response: Response
  try {
    response = await fetch(getDesignerAssetContentPath(assetId), {
      credentials: "same-origin",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    })
  } catch (error) {
    return createAgentBridgeErrorResponse(
      request.id,
      "ASSET_FETCH_FAILED",
      error instanceof Error
        ? error.message
        : "The image asset could not be loaded."
    )
  }

  if (!response.ok) {
    return createAgentBridgeErrorResponse(
      request.id,
      "ASSET_FETCH_FAILED",
      `The image asset returned status ${response.status}.`
    )
  }
  const contentType = response.headers.get("content-type")?.split(";", 1)[0]
  const declaredSize = Number(response.headers.get("content-length"))
  if (
    contentType !== "image/webp" ||
    (Number.isFinite(declaredSize) && declaredSize > MAX_ASSET_CONTENT_BYTES)
  ) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_ASSET",
      "The image asset response is invalid."
    )
  }

  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.byteLength > MAX_ASSET_CONTENT_BYTES || !isWebp(bytes)) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_ASSET",
      "The image asset is not a valid normalized WebP image."
    )
  }

  try {
    await verifyImageDecodes(bytes)
  } catch {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_ASSET",
      "The image asset could not be decoded."
    )
  }

  const beforeCanUndo = editor.undo.canUndo
  const beforeSceneVersion = editor.state.sceneVersion
  const beforeSelection = new Set(editor.state.selectedIds)
  const beforeSnapshot = editor.snapshotPage()
  const figma = createFigmaApi(editor)
  const node = figma.getNodeById(id)
  if (!node) {
    return createAgentBridgeErrorResponse(
      request.id,
      "NODE_NOT_FOUND",
      `Node "${id}" not found.`
    )
  }

  try {
    const image = figma.createImage(bytes)
    const resolvedScaleMode = scaleMode ?? "FILL"
    const existingFills = editor.graph.getNode(id)?.fills ?? []
    if (
      existingFills.length === 1 &&
      existingFills[0]?.type === "IMAGE" &&
      existingFills[0].imageHash === image.hash &&
      existingFills[0].imageScaleMode === resolvedScaleMode
    ) {
      return createAgentBridgeSuccessResponse(request.id, {
        canUndoAfter: beforeCanUndo,
        canUndoBefore: beforeCanUndo,
        imageHash: image.hash,
        mutates: false,
        noOp: true,
        scaleMode: resolvedScaleMode,
        sceneVersionAfter: beforeSceneVersion,
        sceneVersionBefore: beforeSceneVersion,
        success: true,
        toolName: "set_image_fill_from_asset",
      })
    }

    node.fills = [
      {
        color: BLACK,
        imageHash: image.hash,
        imageScaleMode: resolvedScaleMode,
        opacity: 1,
        type: "IMAGE",
        visible: true,
      },
    ]

    const afterSnapshot = editor.snapshotPage()
    const afterSelection = new Set(editor.state.selectedIds)
    editor.pushUndoEntry({
      label: "Agent set image fill from asset",
      forward: () => {
        restoreCoreToolSnapshot(editor, afterSnapshot, afterSelection)
      },
      inverse: () => {
        restoreCoreToolSnapshot(editor, beforeSnapshot, beforeSelection)
      },
    })
    editor.requestRender()

    return createAgentBridgeSuccessResponse(request.id, {
      canUndoAfter: editor.undo.canUndo,
      canUndoBefore: beforeCanUndo,
      imageHash: image.hash,
      mutates: true,
      scaleMode: resolvedScaleMode,
      sceneVersionAfter: editor.state.sceneVersion,
      sceneVersionBefore: beforeSceneVersion,
      success: true,
      toolName: "set_image_fill_from_asset",
    })
  } catch (error) {
    restoreCoreToolSnapshot(editor, beforeSnapshot, beforeSelection)
    return createAgentBridgeErrorResponse(
      request.id,
      "ASSET_APPLY_FAILED",
      error instanceof Error ? error.message : "The image could not be applied."
    )
  }
}

const CANONICAL_SVG_ROOT_ATTRIBUTES = new Set([
  "height",
  "viewBox",
  "width",
  "xmlns",
])
const CANONICAL_SVG_PATH_ATTRIBUTES = new Set([
  "d",
  "fill",
  "fill-rule",
  "stroke",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-width",
])

function escapeSvgAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}

function isSafeCanonicalPaint(value: string) {
  return (
    value === "none" ||
    value === "currentColor" ||
    /^#[0-9a-f]{3,8}$/i.test(value) ||
    /^(?:rgb|rgba|hsl|hsla)\([0-9+\-.,%\s]+\)$/i.test(value) ||
    /^[a-z]{1,32}$/i.test(value)
  )
}

function parseStoredVectorSvg(svg: string, targetWidth?: number) {
  if (!svg) {
    throw new Error("The vector asset is empty.")
  }
  if (new TextEncoder().encode(svg).byteLength > MAX_VECTOR_ASSET_BYTES) {
    throw new Error("The vector asset exceeds the 1 MiB limit.")
  }

  const document = new DOMParser().parseFromString(svg, "image/svg+xml")
  if (document.querySelector("parsererror")) {
    throw new Error("The vector asset is not valid XML.")
  }
  const root = document.documentElement
  if (root.tagName.toLowerCase() !== "svg") {
    throw new Error("The vector asset does not contain an SVG root.")
  }
  for (const attribute of root.getAttributeNames()) {
    if (!CANONICAL_SVG_ROOT_ATTRIBUTES.has(attribute)) {
      throw new Error("The vector asset contains an unexpected root attribute.")
    }
  }

  const width = Number(root.getAttribute("width"))
  const height = Number(root.getAttribute("height"))
  const viewBox = root
    .getAttribute("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number)
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    width > 4096 ||
    height > 4096 ||
    !viewBox ||
    viewBox.length !== 4 ||
    viewBox.some((value) => !Number.isFinite(value)) ||
    viewBox[0] !== 0 ||
    viewBox[1] !== 0 ||
    viewBox[2] !== width ||
    viewBox[3] !== height
  ) {
    throw new Error("The vector asset dimensions are invalid.")
  }

  const paths = [...root.children]
  if (
    paths.length < 1 ||
    paths.length > MAX_VECTOR_PATHS ||
    paths.some((element) => element.tagName.toLowerCase() !== "path")
  ) {
    throw new Error("The vector asset must contain only bounded path nodes.")
  }
  for (const child of root.childNodes) {
    if (
      child.nodeType !== Node.ELEMENT_NODE &&
      (child.nodeType !== Node.TEXT_NODE || child.textContent?.trim())
    ) {
      throw new Error("The vector asset contains unexpected content.")
    }
  }

  const scale = targetWidth === undefined ? 1 : targetWidth / width
  const resolvedWidth = width * scale
  const resolvedHeight = height * scale
  const serializedPaths = paths.map((element) => {
    for (const attribute of element.getAttributeNames()) {
      if (!CANONICAL_SVG_PATH_ATTRIBUTES.has(attribute)) {
        throw new Error(
          "The vector asset contains an unexpected path attribute."
        )
      }
    }
    const rawPath = element.getAttribute("d")
    const fill = element.getAttribute("fill")
    const stroke = element.getAttribute("stroke")
    const fillRule = element.getAttribute("fill-rule")
    const strokeLinecap = element.getAttribute("stroke-linecap")
    const strokeLinejoin = element.getAttribute("stroke-linejoin")
    const strokeWidth = Number(element.getAttribute("stroke-width"))
    if (
      !rawPath ||
      !fill ||
      !stroke ||
      !isSafeCanonicalPaint(fill) ||
      !isSafeCanonicalPaint(stroke) ||
      (fillRule !== "evenodd" && fillRule !== "nonzero") ||
      !new Set(["butt", "round", "square"]).has(strokeLinecap ?? "") ||
      !new Set(["bevel", "miter", "round"]).has(strokeLinejoin ?? "") ||
      !Number.isFinite(strokeWidth) ||
      strokeWidth < 0 ||
      strokeWidth > 4096
    ) {
      throw new Error("The vector asset path styling is invalid.")
    }

    const normalizedPath = svgpath(rawPath).scale(scale).abs().round(4)
    normalizedPath.iterate((segment) => {
      if (
        segment
          .slice(1)
          .some(
            (value) =>
              typeof value !== "number" ||
              !Number.isFinite(value) ||
              Math.abs(value) > 1_000_000
          )
      ) {
        throw new Error("The vector asset path has an unsafe coordinate.")
      }
    }, true)
    const d = normalizedPath.toString()
    if (!d || /(?:nan|infinity)/i.test(d)) {
      throw new Error("The vector asset path is invalid.")
    }

    return `<path d="${escapeSvgAttribute(d)}" fill="${escapeSvgAttribute(fill)}" fill-rule="${fillRule}" stroke="${escapeSvgAttribute(stroke)}" stroke-width="${strokeWidth * scale}" stroke-linecap="${strokeLinecap}" stroke-linejoin="${strokeLinejoin}"/>`
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${resolvedWidth}" height="${resolvedHeight}" viewBox="0 0 ${resolvedWidth} ${resolvedHeight}">${serializedPaths.join("")}</svg>`
}

export async function handleAgentImportSvgFromAsset(
  editor: Editor,
  request: AgentBridgeRequest
): Promise<AgentBridgeResponse> {
  const parsed = ImportSvgFromAssetInputSchema.safeParse(request.params)
  if (!parsed.success) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      "import_svg_from_asset requires a valid Designer asset ID and bounded placement."
    )
  }

  let response: Response
  try {
    response = await fetch(getDesignerAssetContentPath(parsed.data.asset_id), {
      credentials: "same-origin",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    })
  } catch (error) {
    return createAgentBridgeErrorResponse(
      request.id,
      "ASSET_FETCH_FAILED",
      error instanceof Error
        ? error.message
        : "The vector asset could not be loaded."
    )
  }

  if (!response.ok) {
    return createAgentBridgeErrorResponse(
      request.id,
      "ASSET_FETCH_FAILED",
      `The vector asset returned status ${response.status}.`
    )
  }
  const contentType = response.headers.get("content-type")?.split(";", 1)[0]
  const declaredSize = Number(response.headers.get("content-length"))
  if (
    contentType !== "image/svg+xml" ||
    (Number.isFinite(declaredSize) && declaredSize > MAX_VECTOR_ASSET_BYTES)
  ) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_ASSET",
      "The vector asset response is invalid."
    )
  }

  let svg: string
  try {
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (bytes.byteLength > MAX_VECTOR_ASSET_BYTES) {
      throw new Error("The vector asset exceeds the 1 MiB limit.")
    }
    svg = parseStoredVectorSvg(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      parsed.data.target_width
    )
  } catch (error) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_ASSET",
      error instanceof Error ? error.message : "The vector asset is invalid."
    )
  }

  return handleAgentCoreTool(editor, {
    id: request.id,
    method: "agent.core_tool",
    params: {
      args: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.parent_id ? { parent_id: parsed.data.parent_id } : {}),
        svg,
        ...(parsed.data.x !== undefined ? { x: parsed.data.x } : {}),
        ...(parsed.data.y !== undefined ? { y: parsed.data.y } : {}),
      },
      toolName: "import_svg",
    },
  })
}

function hasNoArgs(request: AgentBridgeRequest) {
  if (request.params === undefined) {
    return true
  }

  return isRecord(request.params) && Object.keys(request.params).length === 0
}

export function handleAgentUndoAction(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse {
  if (!hasNoArgs(request)) {
    return createAgentBridgeErrorResponse(
      request.id,
      "INVALID_REQUEST",
      "undo_agent_action does not accept parameters."
    )
  }

  if (!editor.undo.canUndo) {
    return createAgentBridgeErrorResponse(
      request.id,
      "NO_UNDO",
      "No undo action is available for agent mutations."
    )
  }

  const beforeCanUndo = editor.undo.canUndo
  editor.undoAction()
  editor.requestRender()

  return createAgentBridgeSuccessResponse(request.id, {
    undoPerformed: true,
    canUndoAfter: editor.undo.canUndo,
    canUndoBefore: beforeCanUndo,
  })
}

export function handleAgentMutationRequest(
  editor: Editor,
  request: AgentBridgeRequest
): AgentBridgeResponse | Promise<AgentBridgeResponse> | null {
  if (request.method !== "agent.undo_agent_action") {
    const sceneVersionError = validateExpectedSceneVersion(editor, request)
    if (sceneVersionError) return sceneVersionError
  }

  if (request.method === "agent.core_tool") {
    return handleAgentCoreTool(editor, request)
  }

  if (request.method === "agent.set_image_fill_from_asset") {
    return handleAgentSetImageFillFromAsset(editor, request)
  }

  if (request.method === "agent.import_svg_from_asset") {
    return handleAgentImportSvgFromAsset(editor, request)
  }

  if (request.method === "agent.render_design") {
    return handleAgentRenderDesign(editor, request)
  }

  if (request.method === "agent.create_node") {
    return handleAgentCreateNode(editor, request)
  }

  if (request.method === "agent.delete_node") {
    return handleAgentDeleteNode(editor, request)
  }

  if (request.method === "agent.batch_update") {
    return handleAgentBatchUpdate(editor, request)
  }

  if (request.method === "agent.set_node_props") {
    return handleAgentSetNodeProps(editor, request)
  }

  if (request.method === "agent.undo_agent_action") {
    return handleAgentUndoAction(editor, request)
  }

  return null
}
