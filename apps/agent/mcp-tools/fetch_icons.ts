import { createXmcpToolModule } from "../src/agent/server/xmcp-runtime"

const tool = createXmcpToolModule("fetch_icons")

export const schema = tool.schema
export const outputSchema = tool.outputSchema
export const metadata = tool.metadata
export default tool.handler
