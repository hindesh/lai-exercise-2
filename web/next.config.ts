import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The API routes read JSON/CSV artifacts from disk at runtime via dynamic
  // paths, which Next's static tracer can't detect. Explicitly include them so
  // they get bundled into the serverless functions on Vercel.
  outputFileTracingIncludes: {
    "/api/**": ["./artifacts/**/*"],
  },
};

export default nextConfig;
