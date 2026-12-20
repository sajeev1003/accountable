// Runs "npm run seed" and "npm run empty". The keyboard goes straight through, for typing "yes".
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { python, root, setup } from './setup.mjs'

setup()

const result = spawnSync(python, ['-m', 'accountable.cli', ...process.argv.slice(2)], {
  cwd: path.join(root, 'backend'),
  stdio: 'inherit',
})
process.exit(result.status ?? 1)
