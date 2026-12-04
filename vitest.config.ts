import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const sourceDirectory = `${resolve(process.cwd(), "src")}/`;

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@core\\//, replacement: sourceDirectory },
      { find: /^@\\//, replacement: sourceDirectory },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    coverage: { reporter: ["text", "html"] },
  },
});
