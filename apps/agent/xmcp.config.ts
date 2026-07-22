import type { XmcpConfig } from "xmcp"

const config = {
  experimental: {
    adapter: "nextjs",
  },
  http: {
    bodySizeLimit: 1_048_576,
    cors: {
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "Mcp-Protocol-Version",
        "Mcp-Session-Id",
        "Last-Event-Id",
      ],
      credentials: false,
      exposedHeaders: ["Content-Type", "Mcp-Session-Id"],
      methods: ["GET", "POST", "DELETE", "OPTIONS"],
      origin: "*",
    },
    endpoint: "/mcp",
  },
  paths: {
    prompts: false,
    resources: false,
    tools: "mcp-tools",
  },
  template: {
    description:
      "Inspect, create, modify, render, and export editable designs in the connected Designer canvas.",
    name: "designer-agent-mcp",
  },
  typescript: {
    skipTypeCheck: true,
  },
} satisfies XmcpConfig

export default config
