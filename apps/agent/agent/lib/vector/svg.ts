import { XMLParser } from "fast-xml-parser"
import svgpath from "svgpath"

import { MAX_VECTOR_ASSET_BYTES, MAX_VECTOR_PATHS } from "../assets/constants"

type XmlNode = Record<string, unknown>
type Attributes = Record<string, string>

type PaintStyle = {
  fill: string
  fillOpacity: number
  fillRule: "evenodd" | "nonzero"
  opacity: number
  stroke: string
  strokeLinecap: "butt" | "round" | "square"
  strokeLinejoin: "bevel" | "miter" | "round"
  strokeOpacity: number
  strokeWidth: number
}

type CanonicalPath = PaintStyle & { d: string }

export type CanonicalVector = {
  height: number
  pathCount: number
  svg: string
  width: number
}

const parser = new XMLParser({
  allowBooleanAttributes: false,
  attributeNamePrefix: "",
  ignoreAttributes: false,
  parseAttributeValue: false,
  preserveOrder: true,
  processEntities: false,
  trimValues: true,
})

const CONTAINER_TAGS = new Set(["svg", "g"])
const DROPPED_NON_RENDERING_TAGS = new Set(["desc", "metadata", "title"])
const SHAPE_TAGS = new Set([
  "circle",
  "ellipse",
  "line",
  "path",
  "polygon",
  "polyline",
  "rect",
])
const PRESENTATION_ATTRIBUTES = new Set([
  "fill",
  "fill-opacity",
  "fill-rule",
  "opacity",
  "stroke",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-opacity",
  "stroke-width",
])
const IGNORED_SAFE_ATTRIBUTES = new Set([
  "aria-hidden",
  "focusable",
  "id",
  "preserveAspectRatio",
  "role",
  "version",
  "xmlns",
])
const GEOMETRY_ATTRIBUTES = new Set([
  "cx",
  "cy",
  "d",
  "height",
  "points",
  "r",
  "rx",
  "ry",
  "viewBox",
  "width",
  "x",
  "x1",
  "x2",
  "y",
  "y1",
  "y2",
])
const DEFAULT_STYLE: PaintStyle = {
  fill: "#000000",
  fillOpacity: 1,
  fillRule: "nonzero",
  opacity: 1,
  stroke: "none",
  strokeLinecap: "butt",
  strokeLinejoin: "miter",
  strokeOpacity: 1,
  strokeWidth: 1,
}

function toFiniteNumber(value: string | undefined, fallback?: number) {
  if (value === undefined && fallback !== undefined) return fallback
  if (value === undefined || value.trim() === "") {
    throw new Error("The vector contains a missing numeric value.")
  }
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) {
    throw new Error("The vector contains a non-finite numeric value.")
  }
  return parsed
}

function toPositiveNumber(value: string | undefined, fallback?: number) {
  const parsed = toFiniteNumber(value, fallback)
  if (parsed <= 0) {
    throw new Error("The vector contains a non-positive dimension.")
  }
  return parsed
}

function parseOpacity(value: string | undefined, fallback: number) {
  if (value === undefined) return fallback
  const parsed = toFiniteNumber(value)
  if (parsed < 0 || parsed > 1) {
    throw new Error("Vector opacity must be between 0 and 1.")
  }
  return parsed
}

function isSafePaint(value: string) {
  const normalized = value.trim()
  return (
    normalized === "none" ||
    normalized === "currentColor" ||
    /^#[0-9a-f]{3,8}$/i.test(normalized) ||
    /^(?:rgb|rgba|hsl|hsla)\([0-9+\-.,%\s]+\)$/i.test(normalized) ||
    /^[a-z]{1,32}$/i.test(normalized)
  )
}

function parsePaint(value: string | undefined, fallback: string) {
  if (value === undefined) return fallback
  const normalized = value.trim()
  if (!isSafePaint(normalized)) {
    throw new Error("The vector contains an unsupported paint value.")
  }
  return normalized
}

function parseInlineStyle(value: string | undefined) {
  const declarations: Record<string, string> = {}
  if (!value) return declarations

  for (const declaration of value.split(";")) {
    if (!declaration.trim()) continue
    const separator = declaration.indexOf(":")
    if (separator <= 0) {
      throw new Error("The vector contains an invalid inline style.")
    }
    const property = declaration.slice(0, separator).trim()
    const propertyValue = declaration.slice(separator + 1).trim()
    if (
      property === "display" &&
      (propertyValue === "block" || propertyValue === "inline")
    ) {
      continue
    }
    if (!PRESENTATION_ATTRIBUTES.has(property) || !propertyValue) {
      throw new Error(
        `The vector style property "${property}" is not supported.`
      )
    }
    declarations[property] = propertyValue
  }

  return declarations
}

function getStyledAttributes(attributes: Attributes) {
  return { ...attributes, ...parseInlineStyle(attributes.style) }
}

function resolveStyle(
  attributes: Attributes,
  inherited: PaintStyle
): PaintStyle {
  const styled = getStyledAttributes(attributes)
  const fillRule = styled["fill-rule"] ?? inherited.fillRule
  const strokeLinecap = styled["stroke-linecap"] ?? inherited.strokeLinecap
  const strokeLinejoin = styled["stroke-linejoin"] ?? inherited.strokeLinejoin
  if (fillRule !== "evenodd" && fillRule !== "nonzero") {
    throw new Error("The vector contains an unsupported fill rule.")
  }
  if (!new Set(["butt", "round", "square"]).has(strokeLinecap)) {
    throw new Error("The vector contains an unsupported stroke line cap.")
  }
  if (!new Set(["bevel", "miter", "round"]).has(strokeLinejoin)) {
    throw new Error("The vector contains an unsupported stroke line join.")
  }

  const strokeWidth =
    styled["stroke-width"] === undefined
      ? inherited.strokeWidth
      : toFiniteNumber(styled["stroke-width"])
  if (strokeWidth < 0 || strokeWidth > 4096) {
    throw new Error("The vector contains an invalid stroke width.")
  }

  return {
    fill: parsePaint(styled.fill, inherited.fill),
    fillOpacity: parseOpacity(styled["fill-opacity"], inherited.fillOpacity),
    fillRule,
    opacity: inherited.opacity * parseOpacity(styled.opacity, 1),
    stroke: parsePaint(styled.stroke, inherited.stroke),
    strokeLinecap: strokeLinecap as PaintStyle["strokeLinecap"],
    strokeLinejoin: strokeLinejoin as PaintStyle["strokeLinejoin"],
    strokeOpacity: parseOpacity(
      styled["stroke-opacity"],
      inherited.strokeOpacity
    ),
    strokeWidth,
  }
}

function validateAttributes(tagName: string, attributes: Attributes) {
  for (const name of Object.keys(attributes)) {
    if (
      name === "style" ||
      name === "transform" ||
      PRESENTATION_ATTRIBUTES.has(name) ||
      IGNORED_SAFE_ATTRIBUTES.has(name) ||
      (tagName === "svg" && GEOMETRY_ATTRIBUTES.has(name)) ||
      (SHAPE_TAGS.has(tagName) && GEOMETRY_ATTRIBUTES.has(name))
    ) {
      continue
    }
    throw new Error(`The vector attribute "${name}" is not supported.`)
  }
}

function validateTransform(value: string) {
  if (
    !/^(?:\s*(?:matrix|translate|scale|rotate|skewX|skewY)\s*\(\s*[-+0-9.eE,\s]+\)\s*)+$/.test(
      value
    )
  ) {
    throw new Error("The vector contains an unsupported transform.")
  }
  return value
}

function rectPath(attributes: Attributes) {
  const x = toFiniteNumber(attributes.x, 0)
  const y = toFiniteNumber(attributes.y, 0)
  const width = toPositiveNumber(attributes.width)
  const height = toPositiveNumber(attributes.height)
  const rawRx = Math.max(0, toFiniteNumber(attributes.rx, 0))
  const rawRy = Math.max(0, toFiniteNumber(attributes.ry, rawRx))
  const rx = Math.min(rawRx || rawRy, width / 2)
  const ry = Math.min(rawRy || rawRx, height / 2)

  if (!rx && !ry) {
    return `M${x},${y}H${x + width}V${y + height}H${x}Z`
  }
  return `M${x + rx},${y}H${x + width - rx}A${rx},${ry},0,0,1,${x + width},${y + ry}V${y + height - ry}A${rx},${ry},0,0,1,${x + width - rx},${y + height}H${x + rx}A${rx},${ry},0,0,1,${x},${y + height - ry}V${y + ry}A${rx},${ry},0,0,1,${x + rx},${y}Z`
}

function pointsPath(attributes: Attributes, close: boolean) {
  const points = attributes.points
    ?.trim()
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((value) => toFiniteNumber(value))
  if (!points || points.length < 4 || points.length % 2 !== 0) {
    throw new Error("The vector contains invalid polygon points.")
  }
  let d = `M${points[0]},${points[1]}`
  for (let index = 2; index < points.length; index += 2) {
    d += `L${points[index]},${points[index + 1]}`
  }
  return close ? `${d}Z` : d
}

function shapeToPath(tagName: string, attributes: Attributes) {
  switch (tagName) {
    case "path": {
      const d = attributes.d?.trim()
      if (!d || d.length > MAX_VECTOR_ASSET_BYTES) {
        throw new Error("The vector contains an invalid path.")
      }
      return d
    }
    case "circle": {
      const cx = toFiniteNumber(attributes.cx, 0)
      const cy = toFiniteNumber(attributes.cy, 0)
      const r = toPositiveNumber(attributes.r)
      return `M${cx - r},${cy}A${r},${r},0,1,0,${cx + r},${cy}A${r},${r},0,1,0,${cx - r},${cy}Z`
    }
    case "ellipse": {
      const cx = toFiniteNumber(attributes.cx, 0)
      const cy = toFiniteNumber(attributes.cy, 0)
      const rx = toPositiveNumber(attributes.rx)
      const ry = toPositiveNumber(attributes.ry)
      return `M${cx - rx},${cy}A${rx},${ry},0,1,0,${cx + rx},${cy}A${rx},${ry},0,1,0,${cx - rx},${cy}Z`
    }
    case "line":
      return `M${toFiniteNumber(attributes.x1, 0)},${toFiniteNumber(attributes.y1, 0)}L${toFiniteNumber(attributes.x2, 0)},${toFiniteNumber(attributes.y2, 0)}`
    case "polygon":
      return pointsPath(attributes, true)
    case "polyline":
      return pointsPath(attributes, false)
    case "rect":
      return rectPath(attributes)
    default:
      throw new Error(`The vector element "${tagName}" is not supported.`)
  }
}

function applyTransforms(d: string, transforms: string[]) {
  let transformed = svgpath(d)
  for (const transform of transforms) {
    transformed = transformed.transform(transform)
  }
  transformed = transformed.abs().unshort().round(4)
  transformed.iterate((segment) => {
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
      throw new Error("The vector path contains an unsafe coordinate.")
    }
  }, true)
  const output = transformed.toString()
  if (!output || /(?:nan|infinity)/i.test(output)) {
    throw new Error("The vector path could not be normalized.")
  }
  return output
}

function parseAttributes(node: XmlNode): Attributes {
  const value = node[":@"]
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, String(entry)])
  )
}

function serializePaint(paint: string, opacity: number) {
  if (paint === "none" || opacity >= 0.9999) return paint
  const hex = paint.match(/^#([0-9a-f]{6})$/i)?.[1]
  if (!hex) {
    throw new Error(
      "Transparent vector paints must use six-digit hexadecimal colors."
    )
  }
  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  return `rgba(${red},${green},${blue},${Number(opacity.toFixed(4))})`
}

function escapeAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}

function serializePath(path: CanonicalPath) {
  const opacity = path.opacity
  const fill = serializePaint(path.fill, path.fillOpacity * opacity)
  const stroke = serializePaint(path.stroke, path.strokeOpacity * opacity)
  return `<path d="${escapeAttribute(path.d)}" fill="${escapeAttribute(fill)}" fill-rule="${path.fillRule}" stroke="${escapeAttribute(stroke)}" stroke-width="${path.strokeWidth}" stroke-linecap="${path.strokeLinecap}" stroke-linejoin="${path.strokeLinejoin}"/>`
}

function extractRoot(parsed: unknown) {
  if (!Array.isArray(parsed)) {
    throw new Error("The vector document is invalid.")
  }
  const meaningful = parsed.filter((node) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return false
    const keys = Object.keys(node)
    return !keys.some((key) => key === "?xml" || key === "#comment")
  }) as XmlNode[]
  if (meaningful.length !== 1 || !Array.isArray(meaningful[0]?.svg)) {
    throw new Error("The vector document must contain exactly one SVG root.")
  }
  return meaningful[0]
}

export function canonicalizeVectorSvg(input: string): CanonicalVector {
  const inputBytes = Buffer.byteLength(input, "utf8")
  if (!inputBytes || inputBytes > MAX_VECTOR_ASSET_BYTES) {
    throw new Error("The vector response exceeds the 1 MiB input limit.")
  }
  if (/<!\s*(?:doctype|entity)|<\?xml-stylesheet/i.test(input)) {
    throw new Error("The vector contains a prohibited XML declaration.")
  }

  const root = extractRoot(parser.parse(input))
  const rootAttributes = parseAttributes(root)
  validateAttributes("svg", rootAttributes)

  const viewBoxValues = rootAttributes.viewBox
    ?.trim()
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((value) => toFiniteNumber(value))
  if (viewBoxValues && viewBoxValues.length !== 4) {
    throw new Error("The vector viewBox is invalid.")
  }
  const viewBoxX = viewBoxValues?.[0] ?? 0
  const viewBoxY = viewBoxValues?.[1] ?? 0
  const width = viewBoxValues?.[2] ?? toPositiveNumber(rootAttributes.width)
  const height = viewBoxValues?.[3] ?? toPositiveNumber(rootAttributes.height)
  if (width <= 0 || height <= 0 || width > 4096 || height > 4096) {
    throw new Error("The vector dimensions must be between 1 and 4096.")
  }

  const paths: CanonicalPath[] = []
  const normalizationTransform =
    viewBoxX || viewBoxY ? `translate(${-viewBoxX} ${-viewBoxY})` : null

  function visit(
    nodes: unknown[],
    inherited: PaintStyle,
    parentTransforms: string[]
  ) {
    for (const value of nodes) {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        continue
      }
      const node = value as XmlNode
      const tagName = Object.keys(node).find((key) => key !== ":@")
      if (!tagName) continue
      if (tagName === "#comment") continue
      if (DROPPED_NON_RENDERING_TAGS.has(tagName)) continue
      if (tagName === "#text") {
        if (String(node[tagName]).trim()) {
          throw new Error("Text content is not supported in generated vectors.")
        }
        continue
      }
      if (!CONTAINER_TAGS.has(tagName) && !SHAPE_TAGS.has(tagName)) {
        throw new Error(`The vector element "${tagName}" is not supported.`)
      }

      const attributes = parseAttributes(node)
      validateAttributes(tagName, attributes)
      const style = resolveStyle(attributes, inherited)
      const transforms = attributes.transform
        ? [validateTransform(attributes.transform), ...parentTransforms]
        : parentTransforms

      if (CONTAINER_TAGS.has(tagName)) {
        const children = node[tagName]
        if (!Array.isArray(children)) {
          throw new Error("The vector contains an invalid group.")
        }
        visit(children, style, transforms)
        continue
      }

      if (paths.length >= MAX_VECTOR_PATHS) {
        throw new Error(
          `The vector contains more than ${MAX_VECTOR_PATHS} editable paths.`
        )
      }
      const d = shapeToPath(tagName, attributes)
      const allTransforms = normalizationTransform
        ? [...transforms, normalizationTransform]
        : transforms
      paths.push({ ...style, d: applyTransforms(d, allTransforms) })
    }
  }

  const rootStyle = resolveStyle(rootAttributes, DEFAULT_STYLE)
  const rootTransforms = rootAttributes.transform
    ? [validateTransform(rootAttributes.transform)]
    : []
  visit(root.svg as unknown[], rootStyle, rootTransforms)
  if (!paths.length) {
    throw new Error("The vector does not contain any supported editable paths.")
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${paths.map(serializePath).join("")}</svg>`
  if (Buffer.byteLength(svg, "utf8") > MAX_VECTOR_ASSET_BYTES) {
    throw new Error("The normalized vector exceeds the 1 MiB asset limit.")
  }

  return { height, pathCount: paths.length, svg, width }
}

export function scaleCanonicalVectorSvg(
  input: string,
  targetWidth: number
): CanonicalVector {
  const canonical = canonicalizeVectorSvg(input)
  const scale = targetWidth / canonical.width
  const parsed = extractRoot(parser.parse(canonical.svg))
  const scaledPaths: CanonicalPath[] = []

  for (const value of parsed.svg as unknown[]) {
    const node = value as XmlNode
    if (!Array.isArray(node.path)) continue
    const attributes = parseAttributes(node)
    const style = resolveStyle(attributes, DEFAULT_STYLE)
    scaledPaths.push({
      ...style,
      d: applyTransforms(attributes.d ?? "", [`scale(${scale})`]),
      strokeWidth: style.strokeWidth * scale,
    })
  }

  const height = canonical.height * scale
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${targetWidth}" height="${height}" viewBox="0 0 ${targetWidth} ${height}">${scaledPaths.map(serializePath).join("")}</svg>`
  return {
    height,
    pathCount: scaledPaths.length,
    svg,
    width: targetWidth,
  }
}
