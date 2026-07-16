import { defineMcpClientConnection } from "eve/connections"

import { getDesignerMcpUrl } from "../lib/config"
import { DESIGNER_MCP_TOOLS } from "../lib/designer-tools"

export default defineMcpClientConnection({
  description:
    "Inspect, create, modify, render, and export editable designs in the connected Designer canvas.",
  tools: {
    allow: [...DESIGNER_MCP_TOOLS],
  },
  url: getDesignerMcpUrl(),
})
