import { rmSync } from 'node:fs'
import path from 'node:path'
import { defineConfig } from '@playwright/test'
import { apiPort, webPort } from './ports.ts'

const root = path.resolve(import.meta.dirname, '..')

// The tests have a database of their own, and each run starts with a new one.
const databasePath = path.join(root, 'tmp', 'e2e', 'accountable.db')
if (process.env.TEST_WORKER_INDEX === undefined) rmSync(path.dirname(databasePath), { recursive: true, force: true })

export default defineConfig({
  testDir: '.',
  outputDir: path.join(root, 'test-results'),
  // One at a time, because the tests share a database.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list']],
  timeout: 60_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: `http://localhost:${webPort}`,
    channel: 'chrome',
    // Playwright hides scrollbars, which hid a problem with the pipeline's columns. People see them, so the tests do too.
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node scripts/dev.mjs',
    cwd: root,
    wait: { stdout: /Accountable is running/ },
    timeout: 120_000,
    env: {
      ACCOUNTABLE_WEB_PORT: String(webPort),
      ACCOUNTABLE_API_PORT: String(apiPort),
      ACCOUNTABLE_DB_PATH: databasePath,
      ACCOUNTABLE_TESTING: '1',
    },
  },
})
