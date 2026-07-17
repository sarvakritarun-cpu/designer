import { defineToolkit, type Toolkit } from "@assistant-ui/react"

import {
  ImageSearchToolUI,
  ImportImageToolUI,
  PlaceImageToolUI,
  WebFetchToolUI,
  WebSearchToolUI,
} from "./DesignerToolUIs"

export const designerToolToolkit = defineToolkit({
  web_search: { type: "backend", render: WebSearchToolUI },
  web_fetch: { type: "backend", render: WebFetchToolUI },
  search_images: { type: "backend", render: ImageSearchToolUI },
  import_pexels_image: { type: "backend", render: ImportImageToolUI },
  designer__set_image_fill_from_asset: {
    type: "backend",
    render: PlaceImageToolUI,
  },
  set_image_fill_from_asset: { type: "backend", render: PlaceImageToolUI },
} satisfies Toolkit)
