import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The AI tutor reads lesson markdown at request time; ship those files with its serverless function.
  outputFileTracingIncludes: Object.fromEntries(
    ["/api/ai/tutor", "/api/ai/approach", "/api/ai/twist", "/api/ai/plan"].map((route) => [
      route,
      ["./dsa/**/*.md", "./system-design/**/*.md", "./ai-engineering/**/*.md", "./languages/**/*.md", "./roadmaps/**/*.md"],
    ]),
  ),
};

export default nextConfig;
