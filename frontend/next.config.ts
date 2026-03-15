import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Enable standalone output for Docker
  output: 'standalone',

  // Allow loading from backend in Docker network
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://backend:54321/:path*',
      },
    ];
  },
};

export default nextConfig;
