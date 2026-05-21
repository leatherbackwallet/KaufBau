import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

import { defineConfig } from "vitest/config";

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": resolve(here, "src") } },
  test: {
    environment: "node",
    passWithNoTests: true,
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
  },
});
