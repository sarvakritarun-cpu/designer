import {
  FigmaAPI,
  parseSVGPath,
  type Editor,
  type Fill,
  type VectorNetwork,
} from "@open-pencil/core"

import {
  handleAgentMutationRequest,
  type AgentBridgeRequest,
} from "@workspace/open-pencil-react/agent"

export const NIKE_DEMO_PROMPT =
  "Create two square Nike BOGO posts using the attached shoes and logo. Announce “BOGO SALE is back” first, then make the second post a bold product spotlight. Keep every layer editable."

export const NIKE_DEMO_ASSETS = [
  {
    label: "Blue + orange shoe",
    src: "/marketing/hero-demo/nike/shoe-blue-orange.webp",
  },
  {
    label: "Blue + volt shoe",
    src: "/marketing/hero-demo/nike/shoe-blue-volt.webp",
  },
  {
    label: "Nike logo",
    src: "/marketing/hero-demo/nike/nike-swoosh.svg",
  },
] as const

export const NIKE_FRAME_DEFINITIONS = [
  {
    height: 1080,
    id: "nike-bogo-announcement",
    name: "Nike BOGO — Announcement",
    width: 1080,
    x: 0,
    y: 0,
  },
  {
    height: 1080,
    id: "nike-bogo-product",
    name: "Nike BOGO — Product Spotlight",
    width: 1080,
    x: 1160,
    y: 0,
  },
] as const

export const NIKE_FIRST_SHOE_LAYOUT = {
  height: 530,
  width: 722,
  x: 179,
  y: 470,
} as const

export const NIKE_FIRST_FOOTER_LAYOUT = {
  height: 42,
  x: 82,
  y: 1025,
} as const

export type NikeDemoStage =
  | "waiting"
  | "typing"
  | "submitted"
  | "planning"
  | "structure"
  | "post-one"
  | "post-two"
  | "branding"
  | "reviewing"
  | "complete"
  | "paused"

export const NIKE_STAGE_ORDER: readonly NikeDemoStage[] = [
  "waiting",
  "typing",
  "submitted",
  "planning",
  "structure",
  "post-one",
  "post-two",
  "branding",
  "reviewing",
  "complete",
]

export const NIKE_ACTIVITY_DEFINITIONS = [
  { label: "Analyzing the brief and assets", stage: "planning" },
  { label: "Setting up two square posts", stage: "structure" },
  { label: "Composing the sale announcement", stage: "post-one" },
  { label: "Creating the product spotlight", stage: "post-two" },
  { label: "Applying the Nike brand system", stage: "branding" },
  { label: "Reviewing both editable posts", stage: "reviewing" },
] as const satisfies ReadonlyArray<{
  label: string
  stage: NikeDemoStage
}>

export function nikeStageIndex(stage: NikeDemoStage) {
  return NIKE_STAGE_ORDER.indexOf(stage)
}

export function nikeActivityState({
  activityStage,
  paused,
  progressStage,
}: {
  activityStage: NikeDemoStage
  paused: boolean
  progressStage: NikeDemoStage
}) {
  const activityIndex = nikeStageIndex(activityStage)
  const progressIndex = nikeStageIndex(progressStage)

  if (progressStage === "complete" || progressIndex > activityIndex) {
    return "complete" as const
  }
  if (!paused && progressStage === activityStage) {
    return "active" as const
  }
  return "pending" as const
}

export function shouldShowNikePlanner({
  plannerItemCount,
  progressStage,
}: {
  plannerItemCount: number
  progressStage: NikeDemoStage
}) {
  return (
    plannerItemCount > 0 ||
    nikeStageIndex(progressStage) >= nikeStageIndex("planning")
  )
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }

    const handleAbort = () => {
      window.clearTimeout(timeout)
      reject(signal.reason)
    }
    const timeout = window.setTimeout(() => {
      signal.removeEventListener("abort", handleAbort)
      resolve()
    }, ms)
    signal.addEventListener("abort", handleAbort, { once: true })
  })
}

function color(hex: string) {
  const normalized = hex.replace("#", "")
  const value = Number.parseInt(normalized, 16)
  return {
    a: 1,
    b: (value & 0xff) / 255,
    g: ((value >> 8) & 0xff) / 255,
    r: ((value >> 16) & 0xff) / 255,
  }
}

function solidFill(hex: string, opacity = 1): Fill[] {
  return [
    {
      color: color(hex),
      opacity,
      type: "SOLID",
      visible: true,
    },
  ]
}

function imageFill(imageHash: string): Fill[] {
  return [
    {
      color: color("#ffffff"),
      imageHash,
      imageScaleMode: "FIT",
      opacity: 1,
      type: "IMAGE",
      visible: true,
    },
  ]
}

async function mutate(editor: Editor, request: AgentBridgeRequest) {
  const response = await handleAgentMutationRequest(editor, request)
  if (!response) {
    throw new Error(`Unsupported demo mutation: ${request.method}`)
  }
  if (!response.ok) {
    throw new Error(response.error.message)
  }
  return response.result as Record<string, unknown>
}

async function createNode(
  editor: Editor,
  requestId: string,
  params: Record<string, unknown>
) {
  const result = await mutate(editor, {
    id: requestId,
    method: "agent.create_node",
    params,
  })
  const createdNodeId = result.createdNodeId
  if (typeof createdNodeId !== "string") {
    throw new Error("The Nike demo mutation did not return a node id.")
  }
  return createdNodeId
}

async function createTextNode(
  editor: Editor,
  input: {
    color: string
    fontSize: number
    fontWeight: 400 | 500 | 600 | 700 | 800
    height: number
    id: string
    letterSpacing?: number
    lineHeight?: number
    name: string
    parentId: string
    text: string
    width: number
    x: number
    y: number
  }
) {
  const nodeId = await createNode(editor, input.id, {
    height: input.height,
    parentId: input.parentId,
    props: {
      fills: solidFill(input.color),
      fontFamily: "Inter",
      fontSize: input.fontSize,
      fontWeight: input.fontWeight,
      letterSpacing: input.letterSpacing ?? 0,
      name: input.name,
      text: input.text,
      textAutoResize: "NONE",
      ...(input.lineHeight === undefined
        ? {}
        : { lineHeight: input.lineHeight }),
    },
    type: "TEXT",
    width: input.width,
    x: input.x,
    y: input.y,
  })
  await refreshEditorFonts(editor, [input.parentId])
  return nodeId
}

async function fetchBytes(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`Unable to load Nike demo asset "${url}".`)
  }
  return new Uint8Array(await response.arrayBuffer())
}

async function fetchText(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`Unable to load Nike demo asset "${url}".`)
  }
  return response.text()
}

function extractSvgPath(svg: string) {
  const path = svg.match(/<path[^>]*\sd="([^"]+)"/)?.[1]
  if (!path) {
    throw new Error("The Nike logo SVG does not contain a path.")
  }
  return path
}

function scaleVectorNetwork(
  network: VectorNetwork,
  width: number,
  height: number
): VectorNetwork {
  const scaleX = width / 1000
  const scaleY = height / 356.39

  return {
    regions: network.regions.map((region) => ({
      ...region,
      loops: region.loops.map((loop) => [...loop]),
    })),
    segments: network.segments.map((segment) => ({
      ...segment,
      tangentEnd: {
        x: segment.tangentEnd.x * scaleX,
        y: segment.tangentEnd.y * scaleY,
      },
      tangentStart: {
        x: segment.tangentStart.x * scaleX,
        y: segment.tangentStart.y * scaleY,
      },
    })),
    vertices: network.vertices.map((vertex) => ({
      ...vertex,
      x: vertex.x * scaleX,
      y: vertex.y * scaleY,
    })),
  }
}

function createNikeLogo(
  editor: Editor,
  input: {
    color: string
    height: number
    name: string
    parentId: string
    path: string
    width: number
    x: number
    y: number
  }
) {
  const vectorNetwork = scaleVectorNetwork(
    parseSVGPath(input.path),
    input.width,
    input.height
  )
  return editor.graph.createNode("VECTOR", input.parentId, {
    fills: solidFill(input.color),
    height: input.height,
    name: input.name,
    vectorNetwork,
    width: input.width,
    x: input.x,
    y: input.y,
  }).id
}

async function loadNikeAssets(editor: Editor, signal: AbortSignal) {
  const [firstShoe, secondShoe, logoSvg] = await Promise.all([
    fetchBytes(NIKE_DEMO_ASSETS[0].src, signal),
    fetchBytes(NIKE_DEMO_ASSETS[1].src, signal),
    fetchText(NIKE_DEMO_ASSETS[2].src, signal),
  ])
  const figma = new FigmaAPI(editor.graph)

  return {
    firstShoeHash: figma.createImage(firstShoe).hash,
    logoPath: extractSvgPath(logoSvg),
    secondShoeHash: figma.createImage(secondShoe).hash,
  }
}

async function refreshEditorFonts(editor: Editor, frameIds: string[]) {
  await editor.loadFontsForNodes(frameIds)
  await Promise.all(
    editor.canvasRenderers.map((renderer) => renderer.loadFonts())
  )
  editor.requestRender()
}

function focusNikeFrames(editor: Editor, frameIds: string[]) {
  const lastFrame = NIKE_FRAME_DEFINITIONS[NIKE_FRAME_DEFINITIONS.length - 1]
  editor.select(frameIds)
  editor.zoomToBounds(
    -700,
    -80,
    lastFrame.x + lastFrame.width,
    lastFrame.y + lastFrame.height + 80
  )
  editor.requestRender()
}

export async function runNikeCampaignDemo({
  completeGeneration,
  editor,
  onPlannerItemCountChange,
  onPromptLengthChange,
  onStageChange,
  reducedMotion,
  setActiveTool,
  signal,
  startGeneration,
}: {
  completeGeneration: () => void
  editor: Editor
  onPlannerItemCountChange: (count: number) => void
  onPromptLengthChange: (length: number) => void
  onStageChange: (stage: NikeDemoStage) => void
  reducedMotion: boolean
  setActiveTool: (toolName: string) => void
  signal: AbortSignal
  startGeneration: (input: { attachmentCount: number; prompt: string }) => void
}) {
  const delay = (milliseconds: number) =>
    sleep(reducedMotion ? Math.min(milliseconds, 70) : milliseconds, signal)
  const assetsPromise = loadNikeAssets(editor, signal).then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ error, ok: false as const })
  )

  onPlannerItemCountChange(0)
  onPromptLengthChange(0)
  onStageChange("waiting")
  await delay(420)
  onStageChange("typing")

  if (reducedMotion) {
    onPromptLengthChange(NIKE_DEMO_PROMPT.length)
  } else {
    for (let index = 1; index <= NIKE_DEMO_PROMPT.length; index += 2) {
      onPromptLengthChange(Math.min(index, NIKE_DEMO_PROMPT.length))
      await delay(18)
    }
    onPromptLengthChange(NIKE_DEMO_PROMPT.length)
  }

  onStageChange("submitted")
  await delay(420)
  onStageChange("planning")
  startGeneration({
    attachmentCount: NIKE_DEMO_ASSETS.length,
    prompt: NIKE_DEMO_PROMPT,
  })

  if (reducedMotion) {
    onPlannerItemCountChange(NIKE_ACTIVITY_DEFINITIONS.length)
  } else {
    for (let count = 1; count <= NIKE_ACTIVITY_DEFINITIONS.length; count += 1) {
      onPlannerItemCountChange(count)
      await delay(115)
    }
  }
  await delay(260)

  const assetsResult = await assetsPromise
  if (!assetsResult.ok) {
    throw assetsResult.error
  }
  const assets = assetsResult.value
  onStageChange("structure")
  setActiveTool("create_node")
  const firstFrameId = await createNode(editor, "nike_demo_frame_one", {
    height: NIKE_FRAME_DEFINITIONS[0].height,
    props: {
      clipsContent: true,
      fills: solidFill("#f7f7f4"),
      name: NIKE_FRAME_DEFINITIONS[0].name,
    },
    type: "FRAME",
    width: NIKE_FRAME_DEFINITIONS[0].width,
    x: NIKE_FRAME_DEFINITIONS[0].x,
    y: NIKE_FRAME_DEFINITIONS[0].y,
  })
  await delay(260)

  const secondFrameId = await createNode(editor, "nike_demo_frame_two", {
    height: NIKE_FRAME_DEFINITIONS[1].height,
    props: {
      clipsContent: true,
      fills: solidFill("#0b1020"),
      name: NIKE_FRAME_DEFINITIONS[1].name,
    },
    type: "FRAME",
    width: NIKE_FRAME_DEFINITIONS[1].width,
    x: NIKE_FRAME_DEFINITIONS[1].x,
    y: NIKE_FRAME_DEFINITIONS[1].y,
  })
  focusNikeFrames(editor, [firstFrameId, secondFrameId])
  await delay(420)

  onStageChange("post-one")
  setActiveTool("set_text_properties")
  await createTextNode(editor, {
    color: "#242424",
    fontSize: 31,
    fontWeight: 500,
    height: 52,
    id: "nike_demo_one_kicker",
    letterSpacing: -0.7,
    name: "Customer message",
    parentId: firstFrameId,
    text: "YOU CALLED IT OUT. WE BROUGHT IT BACK.",
    width: 850,
    x: 82,
    y: 158,
  })
  await createTextNode(editor, {
    color: "#050505",
    fontSize: 120,
    fontWeight: 800,
    height: 154,
    id: "nike_demo_one_headline",
    letterSpacing: -7,
    lineHeight: 126,
    name: "BOGO headline",
    parentId: firstFrameId,
    text: "BOGO SALE",
    width: 920,
    x: 78,
    y: 232,
  })
  await createTextNode(editor, {
    color: "#050505",
    fontSize: 68,
    fontWeight: 700,
    height: 92,
    id: "nike_demo_one_subheadline",
    letterSpacing: -3,
    lineHeight: 78,
    name: "Sale subheadline",
    parentId: firstFrameId,
    text: "IS BACK.",
    width: 520,
    x: 82,
    y: 370,
  })
  await delay(320)

  setActiveTool("set_image_fill")
  await createNode(editor, "nike_demo_one_shoe", {
    height: NIKE_FIRST_SHOE_LAYOUT.height,
    parentId: firstFrameId,
    props: {
      fills: imageFill(assets.firstShoeHash),
      name: "Blue and orange Nike shoe",
    },
    type: "RECTANGLE",
    width: NIKE_FIRST_SHOE_LAYOUT.width,
    x: NIKE_FIRST_SHOE_LAYOUT.x,
    y: NIKE_FIRST_SHOE_LAYOUT.y,
  })
  await createTextNode(editor, {
    color: "#343434",
    fontSize: 24,
    fontWeight: 600,
    height: NIKE_FIRST_FOOTER_LAYOUT.height,
    id: "nike_demo_one_footer",
    letterSpacing: 2.2,
    name: "Offer details",
    parentId: firstFrameId,
    text: "BUY ONE. GET ONE.  •  LIMITED TIME",
    width: 800,
    x: NIKE_FIRST_FOOTER_LAYOUT.x,
    y: NIKE_FIRST_FOOTER_LAYOUT.y,
  })
  await delay(520)

  onStageChange("post-two")
  setActiveTool("create_node")
  await createNode(editor, "nike_demo_two_glow", {
    height: 530,
    parentId: secondFrameId,
    props: {
      fills: solidFill("#174bff"),
      name: "Electric blue spotlight",
      opacity: 0.94,
    },
    type: "ELLIPSE",
    width: 530,
    x: 498,
    y: 88,
  })
  await createNode(editor, "nike_demo_two_volt_bar", {
    height: 34,
    parentId: secondFrameId,
    props: {
      cornerRadius: 17,
      fills: solidFill("#c8ff19"),
      name: "Volt accent",
      rotation: -7,
    },
    type: "RECTANGLE",
    width: 720,
    x: 298,
    y: 912,
  })
  await createTextNode(editor, {
    color: "#c8ff19",
    fontSize: 25,
    fontWeight: 700,
    height: 40,
    id: "nike_demo_two_kicker",
    letterSpacing: 3.4,
    name: "Member offer",
    parentId: secondFrameId,
    text: "NIKE RUNNING  •  MEMBER OFFER",
    width: 620,
    x: 78,
    y: 158,
  })
  await createTextNode(editor, {
    color: "#ffffff",
    fontSize: 108,
    fontWeight: 800,
    height: 260,
    id: "nike_demo_two_headline",
    letterSpacing: -6,
    lineHeight: 106,
    name: "Performance headline",
    parentId: secondFrameId,
    text: "DOUBLE\nTHE RUN",
    width: 650,
    x: 74,
    y: 230,
  })
  await createTextNode(editor, {
    color: "#ffffff",
    fontSize: 37,
    fontWeight: 600,
    height: 58,
    id: "nike_demo_two_offer",
    letterSpacing: -1.2,
    name: "BOGO offer",
    parentId: secondFrameId,
    text: "BUY ONE. GET ONE.",
    width: 520,
    x: 80,
    y: 526,
  })
  await delay(320)

  setActiveTool("set_image_fill")
  await createNode(editor, "nike_demo_two_shoe", {
    height: 770,
    parentId: secondFrameId,
    props: {
      effects: [
        {
          color: { a: 0.48, b: 0.02, g: 0.02, r: 0.02 },
          offset: { x: 18, y: 32 },
          radius: 58,
          spread: 0,
          type: "DROP_SHADOW",
          visible: true,
        },
      ],
      fills: imageFill(assets.secondShoeHash),
      name: "Blue and volt Nike shoe",
      rotation: 1.5,
    },
    type: "RECTANGLE",
    width: 750,
    x: 300,
    y: 246,
  })
  await delay(520)

  onStageChange("branding")
  setActiveTool("import_svg")
  createNikeLogo(editor, {
    color: "#050505",
    height: 64,
    name: "Nike logo — black",
    parentId: firstFrameId,
    path: assets.logoPath,
    width: 180,
    x: 82,
    y: 64,
  })
  createNikeLogo(editor, {
    color: "#ffffff",
    height: 57,
    name: "Nike logo — white",
    parentId: secondFrameId,
    path: assets.logoPath,
    width: 160,
    x: 80,
    y: 70,
  })
  await createNode(editor, "nike_demo_one_check", {
    height: 46,
    parentId: firstFrameId,
    props: {
      fills: solidFill("#35c766"),
      name: "Confirmation badge",
    },
    type: "ELLIPSE",
    width: 46,
    x: 952,
    y: 156,
  })
  await createTextNode(editor, {
    color: "#ffffff",
    fontSize: 25,
    fontWeight: 800,
    height: 32,
    id: "nike_demo_one_checkmark",
    name: "Confirmation check",
    parentId: firstFrameId,
    text: "✓",
    width: 30,
    x: 961,
    y: 164,
  })
  const ctaId = await createNode(editor, "nike_demo_two_cta", {
    height: 88,
    parentId: secondFrameId,
    props: {
      cornerRadius: 44,
      fills: solidFill("#c8ff19"),
      name: "Shop call to action",
    },
    type: "RECTANGLE",
    width: 330,
    x: 78,
    y: 882,
  })
  await createTextNode(editor, {
    color: "#0b1020",
    fontSize: 26,
    fontWeight: 800,
    height: 36,
    id: "nike_demo_two_cta_text",
    letterSpacing: 1.5,
    name: "Shop label",
    parentId: secondFrameId,
    text: "SHOP THE DROP  →",
    width: 270,
    x: 108,
    y: 908,
  })
  await mutate(editor, {
    id: "nike_demo_cta_shadow",
    method: "agent.batch_update",
    params: {
      operations: [
        {
          id: ctaId,
          props: {
            effects: [
              {
                color: { a: 0.2, b: 0, g: 0, r: 0 },
                offset: { x: 0, y: 14 },
                radius: 30,
                spread: 0,
                type: "DROP_SHADOW",
                visible: true,
              },
            ],
          },
        },
      ],
    },
  })
  await delay(620)

  onStageChange("reviewing")
  setActiveTool("analyze_spacing")
  await refreshEditorFonts(editor, [firstFrameId, secondFrameId])
  focusNikeFrames(editor, [firstFrameId, secondFrameId])
  await delay(820)

  completeGeneration()
  focusNikeFrames(editor, [firstFrameId, secondFrameId])
  onStageChange("complete")

  return { firstFrameId, secondFrameId }
}
