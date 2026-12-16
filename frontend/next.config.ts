import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The repo root has its own lockfile; pin Turbopack to this folder.
  turbopack: { root: __dirname },
};

export default nextConfig;
