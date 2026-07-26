import { createXmcpToolModule } from "../src/agent/server/xmcp-runtime"

const tool = createXmcpToolModule("clear_active_design_selection")

export const schema = tool.schema
export const outputSchema = tool.outputSchema
export const metadata = tool.metadata
export default tool.handler
