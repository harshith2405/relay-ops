import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const npm = (...args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], { stdio: 'inherit' })
if (!existsSync('node_modules/tsx/package.json')) npm('ci', '--include=dev')
npm('run', 'build')
await import('tsx/esm')
await import('./server/index.ts')
