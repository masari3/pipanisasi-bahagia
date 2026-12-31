// Jalankan semua test E2E terhadap server dev + database test terisolasi.
// Server di-restart per file test: rate-limit bucket dan cache compile
// tidak bocor antar-suite, dan suite yang berat (proposal) mulai segar.
// Pakai: npm run test:all   (setup DB dulu: npm run test:db:setup)
import { spawn, spawnSync } from 'node:child_process'
import { testDatabaseUrl, assertTestDb } from './test-db.mjs'

const PORT = process.env.TEST_PORT ?? '3001'
const url = testDatabaseUrl()
assertTestDb(url)
const env = {
  ...process.env,
  DATABASE_URL: url,
  TEST_DATABASE_URL: url,
  TEST_BASE_URL: `http://localhost:${PORT}`,
  // Rate limit tetap AKTIF: test auth memverifikasi brute-force & 429.
  NEXTAUTH_URL: `http://localhost:${PORT}`,
}

const FILES = ['tests/auth.test.ts', 'tests/dashboard.test.ts', 'tests/kegiatan.test.ts', 'tests/proposal.test.ts', 'tests/rab.test.ts', 'tests/donatur.test.ts']
const only = process.argv[2]
const files = only ? FILES.filter((f) => f.includes(only)) : FILES

async function runSuite(file) {
  const server = spawn('npx', ['next', 'dev', '-p', PORT], { env, stdio: ['ignore', 'pipe', 'pipe'], detached: true })
  let log = ''
  server.stdout.on('data', (d) => { log += d })
  server.stderr.on('data', (d) => { log += d })
  try {
    let ready = false
    for (let i = 0; i < 60 && !ready; i++) {
      try {
        const r = await fetch(`http://localhost:${PORT}/auth/login`)
        ready = r.status < 500
      } catch {}
      if (!ready) await new Promise((r) => setTimeout(r, 2000))
    }
    if (!ready) throw new Error('Server test tidak siap:\n' + log.slice(-2000))
    console.log(`\n=== ${file} ===`)
    const r = spawnSync('npx', ['tsx', '--test', file], { env, stdio: 'inherit', timeout: 300_000 })
    return r.status === 0
  } finally {
    try { process.kill(-server.pid, 'SIGTERM') } catch {}
    await new Promise((r) => setTimeout(r, 3000))
  }
}

let failed = 0
for (const file of files) {
  if (!(await runSuite(file))) failed++
}
console.log(failed ? `\n${failed} file test GAGAL` : '\nSemua test lolos')
process.exit(failed ? 1 : 0)
