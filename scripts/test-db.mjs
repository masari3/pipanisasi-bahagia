// Helper database test terisolasi.
// DATABASE_URL utama dibaca dari .env, lalu nama database diganti menjadi
// "<nama>_test". Semua operasi destruktif (db push, seed truncate) hanya
// boleh jalan bila nama database berakhiran _test.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

export function testDatabaseUrl() {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL
  let url = process.env.DATABASE_URL
  if (!url) {
    const env = readFileSync(new URL('../.env', import.meta.url), 'utf8')
    const line = env.split('\n').find((l) => l.startsWith('DATABASE_URL='))
    if (!line) throw new Error('DATABASE_URL tidak ditemukan di .env')
    url = line.slice('DATABASE_URL='.length).trim().replace(/^["']|["']$/g, '')
  }
  const u = new URL(url)
  const db = u.pathname.replace(/^\//, '')
  if (!db.endsWith('_test')) u.pathname = `/${db}_test`
  return u.toString()
}

export function assertTestDb(url) {
  const db = new URL(url).pathname.replace(/^\//, '')
  if (!db.endsWith('_test')) {
    throw new Error(`Menolak operasi: database "${db}" bukan database test (_test)`)
  }
  return db
}

function run(cmd, args, env) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', env })
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} gagal (${r.status})`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = testDatabaseUrl()
  const db = assertTestDb(url)
  const u = new URL(url)
  const pgEnv = { ...process.env, PGPASSWORD: decodeURIComponent(u.password) }
  const psql = ['-h', u.hostname, '-p', u.port || '5432', '-U', decodeURIComponent(u.username), '-d', 'postgres']
  const exists = spawnSync('psql', [...psql, '-tAc', `SELECT 1 FROM pg_database WHERE datname='${db}'`], { env: pgEnv, encoding: 'utf8' })
  if (exists.status !== 0) throw new Error('psql gagal; pastikan PostgreSQL lokal berjalan')
  if (exists.stdout.trim() !== '1') {
    run('psql', [...psql, '-c', `CREATE DATABASE "${db}"`], pgEnv)
    console.log(`Database test ${db} dibuat`)
  }
  const env = { ...process.env, DATABASE_URL: url }
  run('npx', ['prisma', 'db', 'push', '--skip-generate'], env)
  run('npx', ['prisma', 'generate'], env)
  run('npx', ['tsx', 'prisma/seed.ts'], env)
  console.log(`Database test ${db} siap (schema + seed)`)
}
