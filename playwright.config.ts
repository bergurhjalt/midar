import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "apps/events/e2e",
  use: { baseURL: "http://localhost:3000" },
});
