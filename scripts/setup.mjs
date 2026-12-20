// Checks for Node and uv, and installs whatever else is missing.
// Uses only what comes with Node, so it can run before any package is installed.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const isWindows = process.platform === 'win32'

const minimumNode = 24
const virtualEnv = path.join(root, '.venv')

export const python = isWindows
  ? path.join(virtualEnv, 'Scripts', 'python.exe')
  : path.join(virtualEnv, 'bin', 'python')

/** Prints a plain message and stops. */
export function fail(message) {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function checkTools() {
  if (Number(process.versions.node.split('.')[0]) < minimumNode) {
    fail(
      `Accountable needs Node ${minimumNode} or later, and this is Node ${process.versions.node}.\n` +
        'docs/STATUS.md explains how to install it.',
    )
  }
  if (spawnSync('uv', ['--version']).error) {
    fail("Accountable needs uv, and it isn't installed.\ndocs/STATUS.md explains how to install it.")
  }
}

/**
 * Installs one set of packages, unless they're already there for this lock file.
 * The fingerprint is only written once the install has finished, so an interrupted one runs again.
 */
function install({ name, lockFile, folder, ready, run }) {
  const stamp = path.join(folder, '.accountable-installed')
  const fingerprint = createHash('sha256')
    .update(readFileSync(path.join(root, lockFile)))
    .update(`${process.platform} ${process.arch}`)
    .digest('hex')
  if (existsSync(ready) && existsSync(stamp) && readFileSync(stamp, 'utf8') === fingerprint) return

  console.log(`Installing the ${name} packages. This needs an internet connection.`)
  rmSync(stamp, { force: true })
  const result = run({ cwd: root, stdio: 'inherit' })
  if (result.error || result.status !== 0) {
    fail(`The ${name} packages couldn't be installed. Check your internet connection, then try again.`)
  }
  writeFileSync(stamp, fingerprint)
}

/** Makes sure everything Accountable needs is installed. Does nothing, offline, when it already is. */
export function setup() {
  checkTools()
  install({
    name: 'Node',
    lockFile: 'package-lock.json',
    folder: path.join(root, 'node_modules'),
    ready: path.join(root, 'node_modules', 'vite'),
    run: (options) => {
      // npm tells its scripts where it lives. Running it through Node avoids npm.cmd on Windows.
      const npm = process.env.npm_execpath
      if (!npm) fail('Run this through npm, such as "npm run dev" or "npm test".')
      return spawnSync(process.execPath, [npm, 'ci', '--no-audit', '--no-fund'], options)
    },
  })
  install({
    name: 'Python',
    lockFile: 'uv.lock',
    folder: virtualEnv,
    ready: python,
    run: (options) => spawnSync('uv', ['sync', '--locked'], options),
  })
}

/** The path to a script inside an installed Node package. */
export function packageScript(packageName, script) {
  const require = createRequire(path.join(root, 'frontend', 'package.json'))
  return path.join(path.dirname(require.resolve(`${packageName}/package.json`)), script)
}
