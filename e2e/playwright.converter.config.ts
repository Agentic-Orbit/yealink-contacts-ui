import { defineConfig, devices } from "@playwright/test";
import { testPort } from "./helpers/testPort";

const port = testPort("E2E_CONVERTER_PORT", 24186);
const baseURL = `http://127.0.0.1:${port}/tools/yealink-telefonbuch/`;

export default defineConfig({
  testDir: "./converter",
  outputDir: "./test-results/converter",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    locale: "de-DE",
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: `cd ../app/frontend && npm run preview:converter -- --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
