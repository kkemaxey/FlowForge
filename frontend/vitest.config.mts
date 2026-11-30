import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Component and logic tests. jsdom gives the tests a browser-like DOM; esbuild compiles the TSX with the
// same automatic JSX runtime Next uses, so no extra React plugin is needed.
export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
  },
});
