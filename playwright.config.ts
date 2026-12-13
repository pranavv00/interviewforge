import { existsSync } from "node:fs";
import { chromium, defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3290";
export default defineConfig({
  testDir: "./tests",
  use: { baseURL, channel: existsSync(chromium.executablePath()) ? undefined : "chrome" },
  webServer: {
    command: "npm start -- --hostname 127.0.0.1 --port 3290",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
