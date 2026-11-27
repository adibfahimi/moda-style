import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a live stack (Nginx on E2E_BASE_URL), because the
 * flow spans five services and PostgreSQL. Start it with
 * `docker compose up --build` and seed it with `make seed` first.
 *
 * Workers are pinned to one because the specs share the demo catalogue and the
 * seeded admin account.
 */
export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
