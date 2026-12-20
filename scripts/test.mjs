// Runs every test: the frontend's, the backend's, then the end-to-end ones.
// All three run even if one fails, and the command fails if any did.
// A test left marked ".only" counts as a failure, because it would stop the others from running.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { packageScript, python, root, setup } from './setup.mjs'

setup()

const node = process.execPath
const typeCheck = (folder) => [node, [packageScript('typescript', 'bin/tsc'), '--project', folder], '.']

const groups = [
  {
    name: 'Frontend unit tests',
    commands: [
      typeCheck('frontend'),
      typeCheck('e2e'),
      [node, [packageScript('vitest', 'vitest.mjs'), 'run', '--allowOnly=false'], 'frontend'],
    ],
  },
  { name: 'Backend unit tests', commands: [[python, ['-m', 'pytest', '-q'], '.']] },
  {
    name: 'End-to-end tests',
    commands: [[node, [packageScript('@playwright/test', 'cli.js'), 'test', '--forbid-only', '--config', 'e2e/playwright.config.ts'], '.']],
  },
]

const results = groups.map(({ name, commands }) => {
  console.log(`\n=== ${name} ===\n`)
  const passed = commands
    .map(([command, args, folder]) => spawnSync(command, args, { cwd: path.join(root, folder), stdio: 'inherit' }))
    .every((result) => result.status === 0)
  return { name, passed }
})

console.log('\n=== Results ===\n')
for (const { name, passed } of results) console.log(`${passed ? 'Passed' : 'FAILED'}  ${name}`)
process.exit(results.every((result) => result.passed) ? 0 : 1)
