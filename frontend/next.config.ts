import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: {
      "@shared": path.resolve(process.cwd(), "../supabase/functions/_shared"),
    },
  },
};

export default nextConfig;
