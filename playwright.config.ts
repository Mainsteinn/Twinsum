import { defineConfig } from '@playwright/test'

/** Runs against the built page as a plain file server delivers it, without the headers of a real host. */
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.e2e.ts',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4173' },
  // The engines of Chrome and Edge, of Firefox and of Safari.
  projects: (['chromium', 'firefox', 'webkit'] as const).map((browserName) => ({ name: browserName, use: { browserName } })),
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true },
})
