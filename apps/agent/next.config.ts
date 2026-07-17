import type { NextConfig } from "next"
import { withEve } from "eve/next"

const nextConfig: NextConfig = {
  transpilePackages: ["@workspace/open-pencil-react", "@workspace/ui"],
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
  async rewrites() {
    return [
      {
        source: "/api/agent/:path*",
        destination: "/:path*",
      },
    ]
  },
}

export default withEve(nextConfig)
