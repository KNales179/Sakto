import { defineConfig } from '@playwright/test'

// Runs against the production build in the system's Chrome (no browser download).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  workers: 1,
  use: { baseURL: 'http://localhost:4174', channel: 'chrome', serviceWorkers: 'allow', viewport: { width: 400, height: 860 }, locale: 'en-US' },
  webServer: { command: 'npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: false, timeout: 60_000 },
})
