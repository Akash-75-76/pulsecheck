import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./tests/setupEnv.js"],
    hookTimeout: 120000,
    testTimeout: 20000,
    fileParallelism: false,
  },
});
