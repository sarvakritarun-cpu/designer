export const DESIGN_PRINCIPLES = [
  "hierarchy",
  "typography",
  "spacing",
  "alignment",
  "contrast",
  "balance",
  "proximity",
  "scale",
  "repetition",
  "emphasis",
  "negative-space",
  "containment",
  "color-discipline",
] as const

export type DesignPrinciple = (typeof DESIGN_PRINCIPLES)[number]

export type DesignIntent = {
  audience: string
  contentHierarchy: string[]
  focalPoint: string
  layoutStrategy: string
  primaryMessage: string
  purpose: string
  tone: string[]
}

export type RenderDesignNodeInput = {
  children?: RenderDesignNodeInput[]
  height?: number
  props?: Record<string, unknown>
  type: string
  width?: number
  x?: number
  y?: number
}

export type DesignQualityIssue = {
  code: string
  message: string
  nodePath?: string
  principle: DesignPrinciple
  severity: "error" | "warning"
}

export type DesignQualityReport = {
  issues: DesignQualityIssue[]
  metrics: {
    colorCount: number
    contentHeightRatio: number
    contentWidthRatio: number
    fontFamilyCount: number
    largestFontSize: number
    nodeCount: number
    smallestFontSize: number
    textNodeCount: number
  }
  passed: boolean
  principles: readonly DesignPrinciple[]
  profile: "social-post"
  score: number
}

type FlatNode = {
  height: number
  node: RenderDesignNodeInput
  path: string
  width: number
  x: number
  y: number
}

type Rgb = { b: number; g: number; r: number }

const SOCIAL_POST_SIZE = 1080
const MAX_NODE_COUNT = 40
const SAFE_MARGIN_RATIO = 72 / SOCIAL_POST_SIZE
const MIN_BODY_SIZE_RATIO = 28 / SOCIAL_POST_SIZE
const MIN_HEADLINE_SIZE_RATIO = 72 / SOCIAL_POST_SIZE
const MIN_CONTENT_RATIO = 0.35

function finiteNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback
}

function resolvedNumber(
  node: RenderDesignNodeInput,
  key: "height" | "width" | "x" | "y",
  fallback: number
) {
  return finiteNumber(node.props?.[key], finiteNumber(node[key], fallback))
}

function flattenDesign(root: RenderDesignNodeInput) {
  const nodes: FlatNode[] = []

  const visit = (
    node: RenderDesignNodeInput,
    parentX: number,
    parentY: number,
    path: string,
    isRoot = false
  ) => {
    const x = isRoot ? 0 : parentX + resolvedNumber(node, "x", 0)
    const y = isRoot ? 0 : parentY + resolvedNumber(node, "y", 0)
    const width = resolvedNumber(
      node,
      "width",
      node.type === "TEXT" ? 160 : 100
    )
    const height = resolvedNumber(
      node,
      "height",
      node.type === "TEXT" ? 40 : 100
    )

    nodes.push({ height, node, path, width, x, y })
    node.children?.forEach((child, index) => {
      visit(child, x, y, `${path}.children[${index}]`)
    })
  }

  visit(root, 0, 0, "root", true)
  return nodes
}

function isVisible(node: RenderDesignNodeInput) {
  return node.props?.visible !== false && node.props?.opacity !== 0
}

function boundsContain(
  outer: Pick<FlatNode, "height" | "width" | "x" | "y">,
  inner: Pick<FlatNode, "height" | "width" | "x" | "y">
) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

function boxesOverlap(left: FlatNode, right: FlatNode) {
  return (
    left.x < right.x + right.width &&
    left.x + left.width > right.x &&
    left.y < right.y + right.height &&
    left.y + left.height > right.y
  )
}

function normalizeMessage(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
}

function estimatedLineCount(text: string, width: number, fontSize: number) {
  const charactersPerLine = Math.max(1, Math.floor(width / (fontSize * 0.54)))

  return text.split("\n").reduce((total, paragraph) => {
    const words = paragraph.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      return total + 1
    }

    let lines = 1
    let currentLength = 0
    for (const word of words) {
      if (currentLength === 0 && word.length > charactersPerLine) {
        lines += Math.ceil(word.length / charactersPerLine) - 1
        currentLength = word.length % charactersPerLine || charactersPerLine
        continue
      }
      const nextLength =
        currentLength === 0 ? word.length : currentLength + 1 + word.length
      if (nextLength <= charactersPerLine) {
        currentLength = nextLength
      } else {
        lines += Math.ceil(word.length / charactersPerLine)
        currentLength = word.length % charactersPerLine || charactersPerLine
      }
    }
    return total + lines
  }, 0)
}

function parseSolidColor(node: RenderDesignNodeInput): Rgb | null {
  const fills = node.props?.fills
  if (!Array.isArray(fills)) {
    return null
  }

  for (const fill of fills) {
    if (!fill || typeof fill !== "object" || Array.isArray(fill)) {
      continue
    }
    const candidate = fill as Record<string, unknown>
    if (candidate.type !== "SOLID" || candidate.visible === false) {
      continue
    }
    const color = candidate.color
    if (!color || typeof color !== "object" || Array.isArray(color)) {
      continue
    }
    const rgb = color as Record<string, unknown>
    if ([rgb.r, rgb.g, rgb.b].every((channel) => typeof channel === "number")) {
      return { b: rgb.b as number, g: rgb.g as number, r: rgb.r as number }
    }
  }

  return null
}

function relativeLuminance(color: Rgb) {
  const channel = (value: number) => {
    const normalized = Math.max(0, Math.min(1, value))
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4
  }
  return (
    0.2126 * channel(color.r) +
    0.7152 * channel(color.g) +
    0.0722 * channel(color.b)
  )
}

function contrastRatio(foreground: Rgb, background: Rgb) {
  const lighter = Math.max(
    relativeLuminance(foreground),
    relativeLuminance(background)
  )
  const darker = Math.min(
    relativeLuminance(foreground),
    relativeLuminance(background)
  )
  return (lighter + 0.05) / (darker + 0.05)
}

function containingBackground(nodes: FlatNode[], textIndex: number) {
  const text = nodes[textIndex]
  const center = {
    x: text.x + text.width / 2,
    y: text.y + text.height / 2,
  }

  for (let index = textIndex - 1; index >= 0; index -= 1) {
    const candidate = nodes[index]
    if (
      candidate.node.type !== "TEXT" &&
      center.x >= candidate.x &&
      center.x <= candidate.x + candidate.width &&
      center.y >= candidate.y &&
      center.y <= candidate.y + candidate.height &&
      parseSolidColor(candidate.node)
    ) {
      return candidate
    }
  }

  return null
}

function addIssue(issues: DesignQualityIssue[], issue: DesignQualityIssue) {
  if (
    !issues.some(
      (existing) =>
        existing.code === issue.code && existing.nodePath === issue.nodePath
    )
  ) {
    issues.push(issue)
  }
}

export function validateSocialPostDesign(
  root: RenderDesignNodeInput,
  intent: DesignIntent
): DesignQualityReport {
  const issues: DesignQualityIssue[] = []
  const nodes = flattenDesign(root)
  const rootNode = nodes[0]
  const visibleNodes = nodes.filter(({ node }) => isVisible(node))
  const textNodes = visibleNodes.filter(({ node }) => node.type === "TEXT")
  const rootBounds = {
    height: rootNode.height,
    width: rootNode.width,
    x: 0,
    y: 0,
  }
  const safeMargin =
    Math.min(rootNode.height, rootNode.width) * SAFE_MARGIN_RATIO
  const minBodySize = rootNode.width * MIN_BODY_SIZE_RATIO
  const minHeadlineSize = rootNode.width * MIN_HEADLINE_SIZE_RATIO

  if (root.type !== "FRAME") {
    addIssue(issues, {
      code: "ROOT_MUST_BE_FRAME",
      message: "A social post must use a FRAME as its root node.",
      nodePath: "root",
      principle: "containment",
      severity: "error",
    })
  }

  if (
    rootNode.width !== SOCIAL_POST_SIZE ||
    rootNode.height !== SOCIAL_POST_SIZE
  ) {
    addIssue(issues, {
      code: "INVALID_SOCIAL_POST_SIZE",
      message: `The root frame must be exactly ${SOCIAL_POST_SIZE} by ${SOCIAL_POST_SIZE} pixels.`,
      nodePath: "root",
      principle: "scale",
      severity: "error",
    })
  }

  if (root.props?.clipsContent !== true) {
    addIssue(issues, {
      code: "FRAME_MUST_CLIP_CONTENT",
      message:
        "Set root.props.clipsContent to true so intentional bleed cannot escape the post.",
      nodePath: "root",
      principle: "containment",
      severity: "error",
    })
  }

  if (nodes.length > MAX_NODE_COUNT) {
    addIssue(issues, {
      code: "TOO_MANY_NODES",
      message: `Use at most ${MAX_NODE_COUNT} nodes to keep the composition intentional and editable.`,
      nodePath: "root",
      principle: "repetition",
      severity: "error",
    })
  }

  if (textNodes.length === 0) {
    addIssue(issues, {
      code: "MISSING_MESSAGE",
      message: "The social post needs at least one readable text node.",
      principle: "hierarchy",
      severity: "error",
    })
  }

  const allText = textNodes
    .map(({ node }) =>
      typeof node.props?.text === "string" ? node.props.text : ""
    )
    .join(" ")
  const normalizedText = normalizeMessage(allText)
  const normalizedPrimaryMessage = normalizeMessage(intent.primaryMessage)
  if (
    normalizedPrimaryMessage &&
    !normalizedText.includes(normalizedPrimaryMessage)
  ) {
    addIssue(issues, {
      code: "PRIMARY_MESSAGE_MISSING",
      message:
        "The rendered text must contain the primary message declared in the design intent.",
      principle: "emphasis",
      severity: "error",
    })
  }

  const fontSizes = textNodes.map(({ node }) =>
    finiteNumber(node.props?.fontSize, 16)
  )
  const largestFontSize = fontSizes.length ? Math.max(...fontSizes) : 0
  const smallestFontSize = fontSizes.length ? Math.min(...fontSizes) : 0
  const layoutTextNodes = textNodes.map((textNode) => {
    const fontSize = finiteNumber(textNode.node.props?.fontSize, 16)
    const text =
      typeof textNode.node.props?.text === "string"
        ? textNode.node.props.text
        : ""
    const lineHeight = finiteNumber(
      textNode.node.props?.lineHeight,
      fontSize * 1.2
    )
    const autoResize = textNode.node.props?.textAutoResize
    const requiredHeight = text
      ? autoResize === "WIDTH_AND_HEIGHT"
        ? text.split("\n").length * lineHeight
        : estimatedLineCount(text, textNode.width, fontSize) * lineHeight
      : 0
    const requiredWidth = text
      ? Math.max(...text.split("\n").map((line) => line.length)) *
        fontSize *
        0.54
      : 0

    return {
      ...textNode,
      height:
        autoResize === "HEIGHT" || autoResize === "WIDTH_AND_HEIGHT"
          ? Math.max(textNode.height, requiredHeight)
          : textNode.height,
      requiredHeight,
      width:
        autoResize === "WIDTH_AND_HEIGHT"
          ? Math.max(textNode.width, requiredWidth)
          : textNode.width,
    }
  })

  for (const textNode of layoutTextNodes) {
    const fontSize = finiteNumber(textNode.node.props?.fontSize, 16)
    const text =
      typeof textNode.node.props?.text === "string"
        ? textNode.node.props.text
        : ""
    if (fontSize < minBodySize) {
      addIssue(issues, {
        code: "TEXT_TOO_SMALL",
        message: `Text must be at least ${Math.ceil(minBodySize)} pixels for a ${SOCIAL_POST_SIZE}-pixel post.`,
        nodePath: textNode.path,
        principle: "typography",
        severity: "error",
      })
    }

    if (
      typeof textNode.node.props?.fontFamily !== "string" ||
      textNode.node.props.fontFamily.trim().length === 0
    ) {
      addIssue(issues, {
        code: "FONT_FAMILY_MISSING",
        message:
          "Every text node must declare an available font family explicitly.",
        nodePath: textNode.path,
        principle: "typography",
        severity: "error",
      })
    }

    const textAutoResize = textNode.node.props?.textAutoResize
    if (
      text &&
      textAutoResize !== "HEIGHT" &&
      textAutoResize !== "WIDTH_AND_HEIGHT"
    ) {
      if (textNode.height < textNode.requiredHeight * 0.9) {
        addIssue(issues, {
          code: "TEXT_MAY_OVERFLOW",
          message: `The text box is approximately ${Math.ceil(textNode.requiredHeight)} pixels tall when laid out; increase its height or use HEIGHT auto-resize.`,
          nodePath: textNode.path,
          principle: "typography",
          severity: "error",
        })
      }
    }

    const safeBounds = {
      height: rootNode.height - safeMargin * 2,
      width: rootNode.width - safeMargin * 2,
      x: safeMargin,
      y: safeMargin,
    }
    if (!boundsContain(safeBounds, textNode)) {
      addIssue(issues, {
        code: "TEXT_OUTSIDE_SAFE_AREA",
        message: `Keep readable text at least ${Math.round(safeMargin)} pixels from every frame edge.`,
        nodePath: textNode.path,
        principle: "spacing",
        severity: "error",
      })
    }

    const foreground = parseSolidColor(textNode.node)
    const textIndex = nodes.findIndex(({ path }) => path === textNode.path)
    const background = containingBackground(nodes, textIndex)
    const backgroundColor = background ? parseSolidColor(background.node) : null
    if (
      foreground &&
      backgroundColor &&
      contrastRatio(foreground, backgroundColor) < 3
    ) {
      addIssue(issues, {
        code: "LOW_TEXT_CONTRAST",
        message:
          "Text has less than 3:1 estimated contrast against the layer beneath it.",
        nodePath: textNode.path,
        principle: "contrast",
        severity: "error",
      })
    }
  }

  if (textNodes.length > 0 && largestFontSize < minHeadlineSize) {
    addIssue(issues, {
      code: "WEAK_PRIMARY_HIERARCHY",
      message: `The primary headline must be at least ${Math.ceil(minHeadlineSize)} pixels.`,
      principle: "hierarchy",
      severity: "error",
    })
  }

  if (
    textNodes.length > 1 &&
    smallestFontSize > 0 &&
    largestFontSize / smallestFontSize < 1.5
  ) {
    addIssue(issues, {
      code: "FLAT_TYPE_HIERARCHY",
      message:
        "Increase the type-scale difference between primary and supporting text.",
      principle: "hierarchy",
      severity: "warning",
    })
  }

  for (let leftIndex = 0; leftIndex < layoutTextNodes.length; leftIndex += 1) {
    for (
      let rightIndex = leftIndex + 1;
      rightIndex < layoutTextNodes.length;
      rightIndex += 1
    ) {
      if (
        boxesOverlap(layoutTextNodes[leftIndex], layoutTextNodes[rightIndex])
      ) {
        addIssue(issues, {
          code: "TEXT_OVERLAP",
          message: "Text nodes must not overlap each other.",
          nodePath: `${layoutTextNodes[leftIndex].path}, ${layoutTextNodes[rightIndex].path}`,
          principle: "proximity",
          severity: "error",
        })
      }
    }
  }

  for (const flatNode of layoutTextNodes) {
    if (!boundsContain(rootBounds, flatNode)) {
      addIssue(issues, {
        code: "TEXT_OUTSIDE_FRAME",
        message: "Text cannot extend outside the root frame.",
        nodePath: flatNode.path,
        principle: "containment",
        severity: "error",
      })
    }
  }

  const fontFamilies = new Set(
    textNodes
      .map(({ node }) => node.props?.fontFamily)
      .filter((family): family is string => typeof family === "string")
  )
  if (fontFamilies.size > 2) {
    addIssue(issues, {
      code: "TOO_MANY_FONT_FAMILIES",
      message: "Use no more than two font families in one social post.",
      principle: "repetition",
      severity: "warning",
    })
  }

  const colors = new Set(
    visibleNodes
      .map(({ node }) => parseSolidColor(node))
      .filter((color): color is Rgb => Boolean(color))
      .map(({ b, g, r }) => `${r.toFixed(3)}:${g.toFixed(3)}:${b.toFixed(3)}`)
  )
  if (colors.size > 6) {
    addIssue(issues, {
      code: "UNDISCIPLINED_PALETTE",
      message:
        "Use at most six distinct solid colors unless the brief explicitly requires more.",
      principle: "color-discipline",
      severity: "warning",
    })
  }

  const layoutTextByPath = new Map(
    layoutTextNodes.map((node) => [node.path, node])
  )
  const contentNodes = visibleNodes
    .slice(1)
    .map((node) => layoutTextByPath.get(node.path) ?? node)
    .filter((node) => {
      const coversFrame =
        node.width >= rootNode.width * 0.9 &&
        node.height >= rootNode.height * 0.9
      return !coversFrame
    })
  const contentBounds = contentNodes.reduce<{
    bottom: number
    left: number
    right: number
    top: number
  } | null>((bounds, node) => {
    if (!bounds) {
      return {
        bottom: node.y + node.height,
        left: node.x,
        right: node.x + node.width,
        top: node.y,
      }
    }
    return {
      bottom: Math.max(bounds.bottom, node.y + node.height),
      left: Math.min(bounds.left, node.x),
      right: Math.max(bounds.right, node.x + node.width),
      top: Math.min(bounds.top, node.y),
    }
  }, null)
  const contentWidthRatio = contentBounds
    ? Math.min(1, (contentBounds.right - contentBounds.left) / rootNode.width)
    : 0
  const contentHeightRatio = contentBounds
    ? Math.min(1, (contentBounds.bottom - contentBounds.top) / rootNode.height)
    : 0
  if (
    contentWidthRatio < MIN_CONTENT_RATIO &&
    contentHeightRatio < MIN_CONTENT_RATIO
  ) {
    addIssue(issues, {
      code: "UNDERFILLED_COMPOSITION",
      message:
        "The focal composition is too small for the frame; strengthen scale or spatial distribution.",
      principle: "balance",
      severity: "warning",
    })
  }

  const errorCount = issues.filter(
    ({ severity }) => severity === "error"
  ).length
  const warningCount = issues.length - errorCount

  return {
    issues,
    metrics: {
      colorCount: colors.size,
      contentHeightRatio: Number(contentHeightRatio.toFixed(3)),
      contentWidthRatio: Number(contentWidthRatio.toFixed(3)),
      fontFamilyCount: fontFamilies.size,
      largestFontSize,
      nodeCount: nodes.length,
      smallestFontSize,
      textNodeCount: textNodes.length,
    },
    passed: errorCount === 0,
    principles: DESIGN_PRINCIPLES,
    profile: "social-post",
    score: Math.max(0, 100 - errorCount * 18 - warningCount * 4),
  }
}
