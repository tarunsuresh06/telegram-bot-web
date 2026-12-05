import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server for the Docker image.
  output: "standalone",
  // Image paths are only known at run time, so the tracer copies the whole project
  // to be safe. The server needs none of these.
  outputFileTracingExcludes: {
    "/**": [
      "./src/**/*",
      "./test/**/*",
      "./scripts/**/*",
      "./.e2e/**/*",
      "./*.md",
      "./*.ts",
      "./*.mts",
      "./*.mjs",
      "./*.json",
      "./*.yaml",
      "./*.tsbuildinfo",
      "./Dockerfile",
      "./docker-compose.yml",
    ],
  },
  experimental: {
    serverActions: {
      // QR and proof uploads go through Server Actions. Images are capped at
      // 5 MB, and the old panel allowed 6 MiB for the whole request.
      bodySizeLimit: "6mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
