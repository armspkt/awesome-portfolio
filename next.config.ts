import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  ...(process.env.CF_PAGES ? { output: 'export' } : {}),
}

export default nextConfig
