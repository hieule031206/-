import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // NOTE: We use Route Handlers (API) + Supabase, so this app must run in server mode.
  // Static export ("output: export") is not compatible with API routes/database access.
  trailingSlash: true,
};

export default nextConfig;
