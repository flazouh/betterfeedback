import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./examples/next-private-reports/tests",
  timeout: 30_000,
  expect: {
    timeout: 10_000
  },
  use: {
    baseURL: "http://127.0.0.1:3108",
    trace: "retain-on-failure"
  },
  webServer: {
    command:
      "bun run --filter @betterfeedback/example-next-private-reports build && bun run --filter @betterfeedback/example-next-private-reports start -- --port 3108",
    url: "http://127.0.0.1:3108",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    },
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 7"] }
    }
  ]
});
