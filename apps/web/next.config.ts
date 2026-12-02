import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  transpilePackages: ["@workspace/ui"],
  outputFileTracingIncludes: { "/api/invoices/*/pdf": ["./public/fonts/**/*"] },
}

export default nextConfig
