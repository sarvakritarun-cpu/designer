import type { NextConfig } from "next"
import { withEve } from "eve/next"

const nextConfig: NextConfig = {
  // Always defined, so the build replaces every use and drops the unused side.
  env: {
    NEXT_PUBLIC_DESIGNER_ACCOUNTS_AND_AI:
      process.env.NEXT_PUBLIC_DESIGNER_ACCOUNTS_AND_AI === "1" ? "1" : "0",
  },
  images: {
    qualities: [65, 75],
  },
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
