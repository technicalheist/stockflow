/// <reference types="vitest/config" />
import { defineConfig } from "vite";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://stockflow:stockflow@localhost:5432/stockflow_test";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globalSetup: ["src/test/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 60000,
    hookTimeout: 60000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_ACCESS_SECRET: "test-access-secret-min-16-chars",
      JWT_REFRESH_SECRET: "test-refresh-secret-min-16-chars",
      CORS_ORIGIN: "http://localhost:5173",
      LOG_LEVEL: "silent",
      EXPORT_CHUNK_SIZE: "50"
    }
  }
});