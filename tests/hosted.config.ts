import { defineConfig } from "playwright/test";
export default defineConfig({
  testDir: ".",
  testMatch: "hosted.pw.ts",
  workers: 1,
  timeout: 45_000,
  use: { browserName: "chromium", headless: true },
});
