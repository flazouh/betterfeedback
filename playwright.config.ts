import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./examples/next-prisma-shadcn/tests",
  timeout: 30_000,
  expect: {
    timeout: 10_000
  },
  use: {
    baseURL: "http://127.0.0.1:3107",
    trace: "retain-on-failure"
  },
  webServer: {
    command:
      "bun run --filter @betterfeedback/example-next-prisma-shadcn build && bun run --filter @betterfeedback/example-next-prisma-shadcn start -- --port 3107",
    url: "http://127.0.0.1:3107",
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
