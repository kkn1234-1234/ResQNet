import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 90000,
  use: {
    channel: process.env.CI ? undefined : "chrome",
    baseURL: process.env.BASE_URL || "http://127.0.0.1:5174",
    viewport: { width: 1440, height: 960 },
    screenshot: "only-on-failure",
  },
});
