import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  fullyParallel: false,
  use: {
    baseURL: "http://127.0.0.1:3001",
    trace: "on-first-retry",
  },
  webServer: {
    command: "DESIGNER_E2E_BYPASS_AUTH=1 bun --filter agent dev",
    url: "http://127.0.0.1:3001/",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: [
            "--enable-unsafe-swiftshader",
            "--ignore-gpu-blocklist",
            "--use-angle=swiftshader",
          ],
        },
      },
    },
    {
      name: "firefox-landing",
      testMatch: "landing-page.spec.ts",
      use: {
        ...devices["Desktop Firefox"],
      },
    },
    {
      name: "webkit-landing",
      testMatch: "landing-page.spec.ts",
      use: {
        ...devices["Desktop Safari"],
      },
    },
  ],
})
