import { createXmcpToolModule } from "../src/agent/server/xmcp-runtime"

const tool = createXmcpToolModule("get_image")

export const schema = tool.schema
export const outputSchema = tool.outputSchema
export const metadata = tool.metadata
export default tool.handler
