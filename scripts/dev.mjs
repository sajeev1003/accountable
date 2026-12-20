// Starts Accountable: the backend and the frontend together, until Ctrl+C.
import { spawn } from 'node:child_process'
import net from 'node:net'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fail, isWindows, packageScript, python, root, setup } from './setup.mjs'

const startTimeout = 60_000

function readPort(variable, usual) {
  const value = process.env[variable] || String(usual)
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    fail(`${variable} must be a port number from 1 to 65535, not "${value}".`)
  }
  return port
}

function answers(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: 1000 })
    const finish = (result) => {
      socket.destroy()
      resolve(result)
    }
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
    socket.once('timeout', () => finish(false))
  })
}

function canListen(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
  })
}

/** Checks IPv6 too, because "localhost" can open another program that only listens there. */
async function checkPort(port, variable) {
  const taken = (await answers('127.0.0.1', port)) || (await answers('::1', port)) || !(await canListen(port))
  if (!taken) return
  fail(
    `Port ${port} is already in use, perhaps by another copy of Accountable.\n` +
      `Stop the other program, or set ${variable} to use a different port.`,
  )
}

async function isUp(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) })
    await response.arrayBuffer()
    return response.ok
  } catch {
    return false
  }
}

const webPort = readPort('ACCOUNTABLE_WEB_PORT', 5173)
const apiPort = readPort('ACCOUNTABLE_API_PORT', 8000)
if (webPort === apiPort) {
  fail('ACCOUNTABLE_WEB_PORT and ACCOUNTABLE_API_PORT must be different ports.')
}

setup()
await checkPort(webPort, 'ACCOUNTABLE_WEB_PORT')
await checkPort(apiPort, 'ACCOUNTABLE_API_PORT')

const servers = []
let stopping = false

// The servers run directly as Python and Node, with nothing in between that could outlive them.
function start(name, command, args, folder) {
  const child = spawn(command, args, {
    cwd: path.join(root, folder),
    env: {
      ...process.env,
      ACCOUNTABLE_WEB_PORT: String(webPort),
      ACCOUNTABLE_API_PORT: String(apiPort),
      PYTHONUNBUFFERED: '1',
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  })
  const server = { name, child, running: true }
  server.closed = new Promise((resolve) => {
    const closed = () => {
      server.running = false
      resolve()
      if (!stopping) stop(1, `The ${name} stopped unexpectedly. Any message above says why.`)
    }
    child.once('exit', closed)
    child.once('error', closed)
  })
  servers.push(server)
}

async function stop(code, message, { gently = false } = {}) {
  if (stopping) return
  stopping = true
  if (message) console[code ? 'error' : 'log'](`\n${message}`)
  const closed = Promise.all(servers.map((server) => server.closed))
  // Ctrl+C reaches the servers as well. On Windows, kill() ends a program at once, so let them finish first.
  if (gently && isWindows) await Promise.race([closed, sleep(3000)])
  for (const server of servers) if (server.running) server.child.kill()
  await Promise.race([closed, sleep(5000)])
  for (const server of servers) if (server.running) server.child.kill('SIGKILL')
  process.exit(code)
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
  if (signal === 'SIGBREAK' && !isWindows) continue
  process.on(signal, () => stop(0, 'Accountable has stopped.', { gently: true }))
}
// A program that starts this one can stop it with a message, or by going away. The tests do.
if (process.send) {
  process.on('message', (message) => message === 'stop' && stop(0, 'Accountable has stopped.'))
  process.on('disconnect', () => stop(0))
}

start('backend', python, ['-m', 'accountable.main'], 'backend')
start('frontend', process.execPath, [packageScript('vite', 'bin/vite.js'), '--logLevel', 'warn'], 'frontend')

const deadline = Date.now() + startTimeout
while (!stopping) {
  const up = await Promise.all([
    isUp(`http://127.0.0.1:${apiPort}/api/health`),
    isUp(`http://127.0.0.1:${webPort}/`),
  ])
  if (stopping) break
  if (up.every(Boolean)) {
    console.log(`\nAccountable is running at http://localhost:${webPort}`)
    console.log('Press Ctrl+C to stop it.\n')
    break
  }
  if (Date.now() > deadline) await stop(1, "Accountable didn't start within a minute. Any message above says why.")
  await sleep(200)
}
