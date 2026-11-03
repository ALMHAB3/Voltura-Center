import { defineConfig } from '@playwright/test';

const port = process.env.VOLTURA_MOBILE_TEST_PORT ?? '22438';
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  outputDir: '../../generated-artifacts/voltura-mobile-playwright',
  reporter: 'list',
  workers: 1,
  use: {
    baseURL,
    headless: true,
    viewport: { width: 400, height: 720 },
    launchOptions: {
      executablePath: '/repl/tools/bin/chromium',
      args: ['--no-sandbox'],
    },
  },
  webServer: {
    command: `EXPO_PUBLIC_DOMAIN=api.test CI=1 pnpm exec expo start --web --localhost --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
