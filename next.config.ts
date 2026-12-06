import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server for the Docker image.
  output: "standalone",
  // Bundle the S3 SDK so the standalone server can load it without a hashed external alias.
  transpilePackages: ["@aws-sdk/client-s3"],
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
    // QR and proof uploads go through Server Actions. Each image may be 5 MiB.
    // The request limit is a byte count so a valid image cannot fall through to
    // Next's 1 MB default, which the error page used to report as "over 5 MB".
    serverActions: {
      bodySizeLimit: 8 * 1024 * 1024,
    },
    proxyClientMaxBodySize: 8 * 1024 * 1024,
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
