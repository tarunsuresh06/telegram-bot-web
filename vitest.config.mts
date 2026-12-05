import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // Next.js enforces this at build time; in tests it is a no-op.
      "server-only": path.resolve(import.meta.dirname, "test/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["test/unit/**/*.test.ts", "test/db/**/*.test.ts"],
    // Database tests each get their own schema, but share one server.
    fileParallelism: false,
  },
});
