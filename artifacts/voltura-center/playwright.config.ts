import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const localBaseURL = "http://127.0.0.1:22437";
const configuredBaseURL = process.env.TEST_BASE_URL || process.env.VOLTURA_E2E_TEST_BASE_URL;
const baseURL = (() => {
  if (!configuredBaseURL) return localBaseURL;

  const configuredHost = new URL(configuredBaseURL).hostname;
  if (configuredHost.endsWith(".supabase.co")) {
    console.warn("Ignoring a Supabase project URL as the storefront test base; using the local storefront.");
    return localBaseURL;
  }

  return configuredBaseURL;
})();

export default defineConfig({
  testDir: "./e2e",
  outputDir: "../../generated-artifacts/playwright",
  reporter: "list",
  workers: 1,
  use: {
    baseURL,
    headless: true,
    launchOptions: {
      ...(existsSync("/repl/tools/bin/chromium") ? { executablePath: "/repl/tools/bin/chromium" } : {}),
      args: ["--no-sandbox"],
    },
  },
  projects: [
    { name: "desktop", use: { viewport: { width:1280,height:800 } } },
    { name: "mobile", use: { viewport: { width:390,height:844 },isMobile:true,hasTouch:true } },
  ],
});
