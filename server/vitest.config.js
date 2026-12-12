import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    // Runs before every test file: sets test-only env vars in-process.
    // Nothing here reads the developer's server/.env file.
    setupFiles: ["./tests/setup.js"],
    // mongodb-memory-server downloads a MongoDB binary on first use and
    // boots a mongod process per test file, so hooks need room to breathe.
    hookTimeout: 300_000,
    testTimeout: 60_000,
  },
});
