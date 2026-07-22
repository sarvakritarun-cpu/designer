import type { NextConfig } from "next"
import { withEve } from "eve/next"

const nextConfig: NextConfig = {
  transpilePackages: [
    "@workspace/agent-mcp",
    "@workspace/open-pencil-react",
    "@workspace/ui",
  ],
  webpack(config, { isServer }) {
    if (!isServer) {
      config.resolve ??= {}
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
      }
    }
    return config
  },
}

export default withEve(nextConfig)
