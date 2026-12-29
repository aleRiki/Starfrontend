import { defineConfig } from '@playwright/test';

// Usa Edge instalado en Windows; en otros equipos, PW_CHANNEL=chrome o vacío para el Chromium de Playwright.
const channel =
  process.env.PW_CHANNEL ??
  (process.platform === 'win32' ? 'msedge' : undefined);
const sizes = {
  movil: [360, 760],
  tableta: [768, 1024],
  escritorio: [1366, 900],
} as const;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  workers: 3,
  reporter: 'list',
  expect: { timeout: 5_000 },
  use: {
    actionTimeout: 5_000,
    baseURL: 'http://127.0.0.1:3105',
    channel: channel || undefined,
  },
  projects: Object.entries(sizes).map(([name, [width, height]]) => ({
    name,
    use: { viewport: { width, height } },
  })),
  webServer: [
    {
      command: 'node tests/e2e/fake-api.mjs',
      url: 'http://127.0.0.1:3199/health',
      reuseExistingServer: false,
    },
    {
      command:
        'npm run build && npx next start --hostname 127.0.0.1 --port 3105',
      url: 'http://127.0.0.1:3105',
      env: { API_BASE_URL: 'http://127.0.0.1:3199' },
      timeout: 120_000,
      reuseExistingServer: false,
    },
  ],
});
