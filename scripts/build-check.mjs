// Build the design checker's copy of the site into dist-check/ (the same pages without the CSP meta tag) on any OS:
// `TASTE_CHECK=1 astro build` only works in a POSIX shell, so this sets the variable for Windows too.
import { spawnSync } from 'node:child_process'

const run = spawnSync('npx', ['astro', 'build'], { stdio: 'inherit', shell: true, env: { ...process.env, TASTE_CHECK: '1' } })
process.exit(run.status ?? 1)
