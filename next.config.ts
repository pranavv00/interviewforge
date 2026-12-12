import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The AI tutor reads lesson markdown at request time; ship those files with its serverless function.
  outputFileTracingIncludes: {
    "/api/ai/tutor": ["./dsa/**/*.md", "./system-design/**/*.md", "./ai-engineering/**/*.md", "./languages/**/*.md", "./roadmaps/**/*.md"],
  },
};

export default nextConfig;
