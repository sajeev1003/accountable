import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { expect, test } from './fixtures.ts'
import { row, rowAction } from './helpers.ts'

// The start-up script, on ports and a database of its own, beside the app the other tests use.
const root = path.resolve(import.meta.dirname, '..')
const webPort = 5184
const apiPort = 8011

type Running = { child: ChildProcess; output: () => string; stopped: Promise<number | null> }

const folder = mkdtempSync(path.join(os.tmpdir(), 'accountable-start-'))
const started: Running[] = []

function startAccountable(env: Record<string, string> = {}): Running {
  let output = ''
  const child = spawn(process.execPath, ['scripts/dev.mjs'], {
    cwd: root,
    env: {
      ...process.env,
      ACCOUNTABLE_WEB_PORT: String(webPort),
      ACCOUNTABLE_API_PORT: String(apiPort),
      ACCOUNTABLE_DB_PATH: path.join(folder, 'accountable.db'),
      ACCOUNTABLE_TESTING: '',
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  })
  child.stdout!.on('data', (data) => (output += data))
  child.stderr!.on('data', (data) => (output += data))
  const stopped = new Promise<number | null>((resolve) => child.once('exit', resolve))
  const running = { child, output: () => output, stopped }
  started.push(running)
  return running
}

async function stopAccountable(running: Running) {
  if (running.child.exitCode === null && running.child.connected) running.child.send('stop')
  return running.stopped
}

function answers(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: 1500 })
    const finish = (result: boolean) => {
      socket.destroy()
      resolve(result)
    }
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
    socket.once('timeout', () => finish(false))
  })
}

test.describe.configure({ mode: 'serial' })

test.afterAll(async () => {
  await Promise.all(started.map(stopAccountable))
  rmSync(folder, { recursive: true, force: true })
})

test('npm run dev starts both servers on this computer only, and stopping frees both ports', async ({ page }) => {
  const running = startAccountable()
  await expect
    .poll(running.output, { timeout: 60_000 })
    .toContain(`Accountable is running at http://localhost:${webPort}`)

  await page.goto(`http://localhost:${webPort}/`)
  await expect(page).toHaveTitle('Dashboard | Accountable')
  expect((await page.request.get(`http://localhost:${webPort}/api/health`)).ok()).toBe(true)

  const networkAddresses = Object.values(os.networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter((address) => !address.internal && address.family === 'IPv4')
    .map((address) => address.address)
  for (const address of networkAddresses) {
    expect(await answers(address, webPort), `${address}:${webPort} shouldn't answer`).toBe(false)
    expect(await answers(address, apiPort), `${address}:${apiPort} shouldn't answer`).toBe(false)
  }

  expect(await stopAccountable(running)).toBe(0)
  expect(await answers('127.0.0.1', webPort)).toBe(false)
  expect(await answers('127.0.0.1', apiPort)).toBe(false)
})

test('a change made in the app is still there after stopping and starting it', async ({ page }) => {
  const ready = `Accountable is running at http://localhost:${webPort}`
  const first = startAccountable()
  await expect.poll(first.output, { timeout: 60_000 }).toContain(ready)
  await page.goto(`http://localhost:${webPort}/organizations`)
  await rowAction(page, 'Edit', 'Harbor Logistics')
  await page.getByLabel('Name').fill('Harbor Logistics West')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(row(page, 'Harbor Logistics West')).toBeVisible()
  // Leaves the page first, so stopping the servers doesn't log a lost connection.
  await page.goto('about:blank')
  await stopAccountable(first)

  const second = startAccountable()
  await expect.poll(second.output, { timeout: 60_000 }).toContain(ready)
  await page.goto(`http://localhost:${webPort}/organizations`)
  await expect(row(page, 'Harbor Logistics West')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText('1–24 of 24')
  await stopAccountable(second)
})

for (const { port, variable } of [
  { port: webPort, variable: 'ACCOUNTABLE_WEB_PORT' },
  { port: apiPort, variable: 'ACCOUNTABLE_API_PORT' },
]) {
  test(`a port in use gets a plain message naming ${variable}`, async () => {
    const other = net.createServer()
    await new Promise<void>((resolve) => other.listen(port, '127.0.0.1', resolve))
    try {
      const running = startAccountable()
      expect(await running.stopped).toBe(1)
      expect(running.output()).toContain(`Port ${port} is already in use`)
      expect(running.output()).toContain(`set ${variable} to use a different port`)
      expect(running.output()).not.toContain('Accountable is running')
    } finally {
      await new Promise((resolve) => other.close(resolve))
    }
  })
}
