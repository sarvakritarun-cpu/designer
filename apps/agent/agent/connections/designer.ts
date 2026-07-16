import { defineMcpClientConnection } from "eve/connections"

import { getDesignerMcpUrl } from "../lib/config"
import { designerToolApproval } from "../lib/designer-approval"

export default defineMcpClientConnection({
  approval: designerToolApproval,
  description:
    "Inspect, create, modify, render, and export editable designs in the connected Designer canvas.",
  url: getDesignerMcpUrl(),
})
