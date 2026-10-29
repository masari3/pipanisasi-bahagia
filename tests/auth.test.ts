/**
 * Test autentikasi (end-to-end) — jalankan dengan:
 *
 *   npm run test:auth
 *
 * Berjalan terhadap server development yang hidup lewat HTTP sungguhan, karena
 * route handler memanggil `auth()` yang membaca konteks request dari
 * AsyncLocalStorage Next.js — tidak bisa dipanggil dari proses Node biasa.
 *
 * Skenario:
 *   - register: validasi gagal, sukses, role selalu DONATUR, tanpa kebocoran akun
 *   - login: sukses/gagal, tamu diarahkan ke /auth/login, user login diarahkan ke /dashboard
 *   - lupa + reset password: respons generik & seragam, token ter-hash di DB,
 *     sekali pakai, kedaluwarsa ditolak, password benar-benar berubah
 *   - /api/profile: menolak tamu, mengubah nama saja, menolak field sensitif
 *   - /api/profile/password: mewajibkan password saat ini, menolak password sama
 *   - tidak ada hash/token/secret yang bocor ke respons client
 *
 * Semua akun memakai identitas unik per-run dan dibersihkan setelah test,
 * sehingga tidak menyentuh data seed.
 */

import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const BASE = process.env.TEST_BASE_URL ?? 'http://localhost:3000'
const RUN = randomUUID().slice(0, 8)
const uniq = (label: string) => `${label}-${RUN}@uji.test`

// Tipe longgar untuk Prisma Client agar test tidak bergantung pada hasil
// generate yang bisa berubah antarversi. Hanya kolom yang dipakai test.
interface TestPrisma {
  user: {
    findUnique(args: unknown): Promise<Record<string, unknown> | null>;
    deleteMany(args: unknown): Promise<unknown>;
  };
  userRole: { deleteMany(args: unknown): Promise<unknown> };
  verificationToken: {
    findMany(args: unknown): Promise<Array<Record<string, unknown>>>;
    count(args: unknown): Promise<number>;
    deleteMany(args: unknown): Promise<unknown>;
    updateMany(args: unknown): Promise<unknown>;
  };
  $connect(): Promise<void>;
  $disconnect(): Promise<void>;
}

let prisma: TestPrisma
const createdEmails: string[] = []

/**
 * IP tiruan unik per panggilan, diacak tiap run.
 *
 * Route memakai X-Forwarded-For sebagai kunci rate limit. Bucket limiter
 * in-memory hidup di proses server dan bertahan antar-run test, jadi IP harus
 * diacak (bukan urutan tetap) agar run berikutnya tidak mewarisi kuota lama.
 */
function nextIp(): string {
  return [
    203,
    Math.floor(Math.random() * 256),
    Math.floor(Math.random() * 256),
    Math.floor(Math.random() * 254) + 1,
  ].join('.')
}

async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': nextIp(),
      ...(init.headers ?? {}),
    },
  })
  const text = await res.text()
  let json: Record<string, unknown> | null = null
  try {
    json = JSON.parse(text) as Record<string, unknown>
  } catch {
    json = null
  }
  return { res, text, json }
}

/** Klien HTTP yang membawa cookie sesi, dipakai untuk test terproteksi. */
function makeClient() {
  const jar = new Map<string, string>()
  // Satu IP per klien, sehingga rangkaian request login tidak saling berbagi
  // kuota rate limit dengan klien lain.
  const ip = nextIp()

  function storeCookies(res: Response) {
    for (const raw of res.headers.getSetCookie()) {
      const [pair] = raw.split(';')
      const idx = pair.indexOf('=')
      if (idx > 0) jar.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim())
    }
  }

  async function request(path: string, init: RequestInit = {}) {
    const cookieHeader = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ')
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': ip,
        ...(init.headers ?? {}),
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
      },
      redirect: 'manual',
    })
    storeCookies(res)
    const text = await res.text()
    let json: Record<string, unknown> | null = null
    try {
      json = JSON.parse(text) as Record<string, unknown>
    } catch {
      json = null
    }
    return { res, text, json }
  }

  async function login(email: string, password: string) {
    const csrf = await request('/api/auth/csrf')
    const token = (csrf.json as { csrfToken?: string } | null)?.csrfToken
    if (!token) throw new Error('csrfToken tidak diterima')

    return request('/api/auth/callback/credentials', {
      method: 'POST',
      body: new URLSearchParams({
        csrfToken: token,
        email,
        password,
        callbackUrl: '/dashboard',
      }).toString(),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    })
  }

  return { request, login, jar }
}

/** Membuat akun uji lewat Prisma. Password di-hash memakai bcrypt (sama seperti aplikasi). */
async function seedUser(email: string, password: string, role = 'DONATUR') {
  const bcrypt = await import('bcryptjs')
  const hash = await bcrypt.hash(password, 10)

  const user = (await (prisma as unknown as {
    user: {
      create(args: unknown): Promise<{ id: string }>;
    };
  }).user.create({
    data: {
      email,
      name: 'Akun Uji',
      password: hash,
      emailVerified: new Date(),
      userRoles: {
        create: {
          role: {
            connectOrCreate: {
              where: { name: role },
              create: { name: role, description: 'Role uji' },
            },
          },
        },
      },
    },
    select: { id: true },
  })) as { id: string }

  createdEmails.push(email)
  return user.id
}

describe('Modul Auth (E2E)', () => {
  before(async () => {
    const { PrismaClient } = await import('@prisma/client')
    prisma = new PrismaClient() as unknown as TestPrisma
    await prisma.$connect()

    // Pastikan server development benar-benar hidup sebelum test berjalan.
    const res = await fetch(`${BASE}/auth/login`)
    if (!res.ok) {
      throw new Error(
        `Server di ${BASE} tidak merespons (status ${res.status}). Jalankan \`npm run dev\` terlebih dahulu.`
      )
    }
  })

  after(async () => {
    if (createdEmails.length > 0) {
      await prisma.verificationToken.deleteMany({
        where: { identifier: { in: createdEmails } },
      })
      await prisma.userRole.deleteMany({
        where: { user: { email: { in: createdEmails } } },
      })
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } })
    }
    await prisma.$disconnect()
  })

  describe('POST /api/auth/register', () => {
    it('menolak body bukan JSON dengan pesan validasi', async () => {
      const res = await fetch(`${BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': nextIp() },
        body: 'bukan-json',
      })
      const json = (await res.json()) as { success: boolean; message: string }

      assert.equal(res.status, 400)
      assert.equal(json.success, false)
      assert.notEqual(json.message, '')
    })

    it('menolak email tidak valid', async () => {
      const { res, json } = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name: 'Uji', email: 'bukan-email', password: 'password-kuat' }),
      })

      assert.equal(res.status, 400)
      assert.equal(json?.success, false)
      assert.match(String(json?.message), /email/i)
    })

    it('menolak password terlalu pendek', async () => {
      const { res, json } = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name: 'Uji', email: uniq('pendek'), password: 'abc' }),
      })

      assert.equal(res.status, 400)
      assert.equal(json?.success, false)
    })

    it('membuat akun dengan role DONATUR dan password ter-hash', async () => {
      const email = uniq('donatur')
      const { res, json } = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name: 'Donatur Uji', email, password: 'password-kuat' }),
      })

      assert.equal(res.status, 202)
      assert.equal(json?.success, true)

      const user = (await prisma.user.findUnique({
        where: { email },
        include: { userRoles: { include: { role: true } } },
      })) as unknown as {
        password: string | null;
        userRoles: Array<{ role: { name: string } }>;
      } | null

      assert.ok(user, 'akun seharusnya tersimpan')
      assert.deepEqual(user.userRoles.map((ur) => ur.role.name), ['DONATUR'])

      assert.ok(user.password)
      assert.notEqual(user.password, 'password-kuat')
      assert.ok(user.password.startsWith('$2'), 'password seharusnya bcrypt hash')

      createdEmails.push(email)
    })

    it('tidak membocorkan keberadaan akun untuk email terdaftar', async () => {
      const email = uniq('duplikat')
      await seedUser(email, 'password-lama')

      const { res, json } = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name: 'Peniru', email, password: 'password-baru' }),
      })

      // Respons seragam dengan pendaftaran baru — bukan 409.
      assert.equal(res.status, 202)
      assert.equal(json?.success, true)
      assert.doesNotMatch(String(json?.message), /sudah terdaftar|already registered/i)

      // Akun asli tidak tertimpa: password lama masih bisa dipakai login.
      const client = makeClient()
      const loginRes = await client.login(email, 'password-lama')
      assert.equal(loginRes.res.status, 302, 'password lama tidak boleh berubah')
    })

    it('tidak membocorkan hash, password, atau secret di respons', async () => {
      const email = uniq('bocor')
      const { text } = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name: 'Uji Bocor', email, password: 'password-kuat' }),
      })

      assert.doesNotMatch(text, /\$2[aby]/, 'tidak boleh memuat bcrypt hash')
      assert.doesNotMatch(text, /"password"\s*:/, 'tidak boleh memuat field password')
      assert.doesNotMatch(text, /NEXTAUTH_SECRET|DATABASE_URL/i)

      // Didaftarkan ke daftar cleanup agar tidak menyisakan akun test.
      createdEmails.push(email)
    })
  })

  describe('Login & proteksi halaman', () => {
    it('login sukses menyetel cookie sesi', async () => {
      const email = uniq('login')
      await seedUser(email, 'password-asli')

      const client = makeClient()
      const { res } = await client.login(email, 'password-asli')

      assert.equal(res.status, 302)
      assert.ok(client.jar.has('authjs.session-token'), 'cookie sesi seharusnya diset')
    })

    it('login gagal tidak menyetel cookie sesi', async () => {
      const email = uniq('login-gagal')
      await seedUser(email, 'password-asli')

      const client = makeClient()
      await client.login(email, 'password-salah')

      assert.ok(!client.jar.has('authjs.session-token'), 'login gagal tidak boleh menyetel sesi')
    })

    it('membatasi brute-force: setelah 5 gagal, password benar pun ditolak', async () => {
      const email = uniq('bruteforce')
      await seedUser(email, 'password-asli')

      // 6 percobaan gagal berturut-turut (batas: 5 per 15 menit per email).
      const attacker = makeClient()
      for (let i = 0; i < 6; i++) {
        await attacker.login(email, `salah-${i}`)
      }

      // Password yang benar pun harus ditolak selama jendela berlaku.
      const after = makeClient()
      await after.login(email, 'password-asli')
      assert.ok(
        !after.jar.has('authjs.session-token'),
        'setelah kuota habis, login harus ditolak meski password benar'
      )

      // Akun lain tidak terkena dampak (kunci rate limit per email).
      const lainEmail = uniq('bruteforce-lain')
      await seedUser(lainEmail, 'password-asli')
      const lain = makeClient()
      assert.equal(
        (await lain.login(lainEmail, 'password-asli')).res.status,
        302,
        'akun lain seharusnya tetap bisa login'
      )
      assert.ok(lain.jar.has('authjs.session-token'), 'akun lain harus mendapat sesi')
    })

    it('mengarahkan tamu dari /dashboard ke halaman login', async () => {
      const res = await fetch(`${BASE}/dashboard`, { redirect: 'manual' })
      const location = res.headers.get('location') ?? ''

      assert.ok(res.status === 307 || res.status === 308, `dapat ${res.status}`)
      assert.match(location, /\/auth\/login/)
    })

    it('mengarahkan user login dari /auth/login ke /dashboard', async () => {
      const email = uniq('auth-redirect')
      await seedUser(email, 'password-asli')

      const client = makeClient()
      await client.login(email, 'password-asli')

      const { res } = await client.request('/auth/login')
      const location = res.headers.get('location') ?? ''

      assert.ok(res.status === 307 || res.status === 308, `dapat ${res.status}`)
      assert.match(location, /\/dashboard/)
    })
  })

  describe('Lupa & reset password', () => {
    it('memberi respons generik untuk email yang tidak terdaftar', async () => {
      const { res, json } = await api('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: uniq('tidak-ada') }),
      })

      assert.equal(res.status, 200)
      assert.equal(json?.success, true)
      assert.doesNotMatch(String(json?.message), /tidak terdaftar|not found/i)
    })

    it('respons identik untuk email terdaftar maupun tidak terdaftar', async () => {
      const email = uniq('seragam')
      await seedUser(email, 'password-asli')

      const ada = await api('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      const tidakAda = await api('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: uniq('kosong') }),
      })

      assert.equal(ada.json?.message, tidakAda.json?.message)
    })

    it('token disimpan ter-hash (bukan mentah) di database', async () => {
      const email = uniq('hash')
      await seedUser(email, 'password-asli')

      const { res } = await api('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      assert.equal(res.status, 200)

      const tersimpan = (await prisma.verificationToken.findMany({
        where: { identifier: email },
      })) as Array<{ token: string }>

      assert.equal(tersimpan.length, 1)
      assert.equal(tersimpan[0].token.length, 64, 'seharusnya sha256 hex')
      assert.doesNotMatch(tersimpan[0].token, /[+\/=]/, 'seharusnya hex, bukan base64')
    })

    it('respons lupa-password tidak memuat token mentah', async () => {
      const email = uniq('tokbocor')
      await seedUser(email, 'password-asli')

      const { text } = await api('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })

      assert.doesNotMatch(text, /[0-9a-f]{64}/, 'token mentah tidak boleh muncul')
    })

    it('membatasi permintaan berlebih dari satu IP (429)', async () => {
      // Satu IP tiruan tetap untuk seluruh panggilan, sehingga semua request
      // berbagi satu bucket rate limit. Batas sebenarnya tidak dibaca dari
      // env test process (nilai env hanya terlihat oleh server), melainkan
      // diturunkan dari perilaku yang diamati: kirim sampai muncul 429.
      const ip = `198.51.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 254) + 1}`
      const call = () =>
        api('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'x-forwarded-for': ip },
          body: JSON.stringify({ email: uniq('rl') }),
        })

      const MAX_ATTEMPTS = 6
      const statuses: number[] = []
      for (let i = 0; i < MAX_ATTEMPTS; i++) {
        statuses.push((await call()).res.status)
      }

      const first429 = statuses.indexOf(429)

      // Harus ada minimal satu permintaan yang diterima, lalu pembatasan
      // aktif dan tetap aktif untuk permintaan berikutnya.
      assert.ok(first429 > 0, `harus ada 200 sebelum 429, dapat: ${statuses.join(',')}`)
      assert.deepEqual(
        statuses.slice(0, first429),
        Array(first429).fill(200),
        'permintaan sebelum batas seharusnya diterima'
      )
      assert.deepEqual(
        statuses.slice(first429),
        Array(statuses.length - first429).fill(429),
        'permintaan melebihi batas seharusnya 429 terus'
      )
    })
  })

  describe('POST /api/auth/reset-password', () => {
    it('menolak token yang tidak dikenal', async () => {
      const { res } = await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          token: 'a'.repeat(64),
          password: 'password-baru',
          confirmPassword: 'password-baru',
        }),
      })
      assert.equal(res.status, 400)
    })

    it('menolak konfirmasi password yang tidak sama', async () => {
      const { res } = await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          token: 'b'.repeat(64),
          password: 'password-baru',
          confirmPassword: 'berbeda',
        }),
      })
      assert.equal(res.status, 400)
    })

    it('menolak password terlalu pendek', async () => {
      const { res } = await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: 'c'.repeat(64), password: 'abc', confirmPassword: 'abc' }),
      })
      assert.equal(res.status, 400)
    })

    it('mengganti password bila token valid, lalu token tak bisa dipakai lagi', async () => {
      const email = uniq('reset')
      await seedUser(email, 'password-lama')

      // Token dibuat memakai helper yang sama yang dipakai route handler.
      const { issueToken } = await import('../src/lib/reset-token')
      const { raw } = await issueToken(email)

      const passwordBaru = 'password-baru-sekali'
      const { res, json } = await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: raw, password: passwordBaru, confirmPassword: passwordBaru }),
      })

      assert.equal(res.status, 200)
      assert.equal(json?.success, true)

      // Login dengan password baru harus berhasil.
      const client = makeClient()
      assert.equal(
        (await client.login(email, passwordBaru)).res.status,
        302,
        'login dengan password baru seharusnya berhasil'
      )

      // Token sekali pakai: reset ulang dengan token sama harus gagal.
      const ulang = await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: raw, password: 'password-lagi', confirmPassword: 'password-lagi' }),
      })
      assert.equal(ulang.res.status, 400, 'token tidak boleh bisa dipakai dua kali')

      const sisa = await prisma.verificationToken.count({ where: { identifier: email } })
      assert.equal(sisa, 0, 'token seharusnya terhapus setelah dipakai')
    })

    it('menolak token yang sudah kedaluwarsa', async () => {
      const email = uniq('kedaluwarsa')
      await seedUser(email, 'password-asli')

      const { issueToken } = await import('../src/lib/reset-token')
      const { raw } = await issueToken(email)

      // Mundurkan tenggat agar dianggap kedaluwarsa.
      await prisma.verificationToken.updateMany({
        where: { identifier: email },
        data: { expires: new Date(Date.now() - 60_000) },
      })

      const { res } = await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: raw, password: 'password-baru', confirmPassword: 'password-baru' }),
      })
      assert.equal(res.status, 400)

      // Password lama masih berlaku.
      const client = makeClient()
      assert.equal(
        (await client.login(email, 'password-asli')).res.status,
        302,
        'password tidak boleh berubah'
      )
    })
  })

  describe('/api/profile', () => {
    it('GET menolak tamu', async () => {
      const { res } = await api('/api/profile')
      assert.equal(res.status, 401)
    })

    it('PATCH menolak tamu', async () => {
      const { res } = await api('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: 'X' }),
      })
      assert.equal(res.status, 401)
    })

    it('GET mengembalikan profil sendiri sesudah login, tanpa password', async () => {
      const email = uniq('profil')
      const userId = await seedUser(email, 'password-asli')

      const client = makeClient()
      await client.login(email, 'password-asli')

      const { res, json } = await client.request('/api/profile')
      assert.equal(res.status, 200)

      const data = json?.data as { id: string; email: string; password?: string }
      assert.equal(data.id, userId)
      assert.equal(data.email, email)
      assert.equal(data.password, undefined, 'password tidak boleh ikut terkirim')
    })

    it('PATCH mengubah nama, tapi menolak perubahan field sensitif', async () => {
      const email = uniq('sensitif')
      const userId = await seedUser(email, 'password-asli')

      const client = makeClient()
      await client.login(email, 'password-asli')

      // Coba menyunting email, password, role, isActive, dan id lewat body.
      const { res } = await client.request('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: 'Nama Baru',
          email: 'penyusup@contoh.test',
          password: 'hacked',
          role: 'SUPER_ADMIN',
          isActive: false,
          id: randomUUID(),
        }),
      })
      assert.equal(res.status, 200)

      const ulang = (await prisma.user.findUnique({
        where: { id: userId },
        include: { userRoles: { include: { role: true } } },
      })) as unknown as {
        name: string | null;
        email: string | null;
        password: string | null;
        userRoles: Array<{ role: { name: string } }>;
      } | null

      assert.ok(ulang)
      assert.equal(ulang.name, 'Nama Baru', 'nama seharusnya boleh berubah')
      assert.equal(ulang.email, email, 'email tidak boleh berubah')
      assert.ok(ulang.password)
      assert.notEqual(ulang.password, 'hacked', 'password tidak boleh berubah')
      assert.equal(ulang.userRoles[0]?.role.name, 'DONATUR', 'role tidak boleh berubah')
    })

    it('PATCH menolak nama terlalu pendek', async () => {
      const email = uniq('nama-pendek')
      await seedUser(email, 'password-asli')

      const client = makeClient()
      await client.login(email, 'password-asli')

      const { res } = await client.request('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: 'A' }),
      })
      assert.equal(res.status, 400)
    })
  })

  describe('/api/profile/password', () => {
    it('menolak tamu', async () => {
      const { res } = await api('/api/profile/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: 'x',
          newPassword: 'password-baru',
          confirmPassword: 'password-baru',
        }),
      })
      assert.equal(res.status, 401)
    })

    it('menolak password saat ini yang salah', async () => {
      const email = uniq('pass-salah')
      await seedUser(email, 'password-asli')

      const client = makeClient()
      await client.login(email, 'password-asli')

      const { res } = await client.request('/api/profile/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: 'password-salah',
          newPassword: 'password-baru',
          confirmPassword: 'password-baru',
        }),
      })
      assert.equal(res.status, 400)

      // Password lama masih berlaku.
      const c2 = makeClient()
      assert.equal((await c2.login(email, 'password-asli')).res.status, 302)
    })

    it('menolak password baru yang sama dengan saat ini', async () => {
      const email = uniq('pass-sama')
      await seedUser(email, 'password-asli')

      const client = makeClient()
      await client.login(email, 'password-asli')

      const { res } = await client.request('/api/profile/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: 'password-asli',
          newPassword: 'password-asli',
          confirmPassword: 'password-asli',
        }),
      })
      assert.equal(res.status, 400)
    })

    it('mengganti password bila password saat ini benar', async () => {
      const email = uniq('pass-ganti')
      await seedUser(email, 'password-asli')

      const client = makeClient()
      await client.login(email, 'password-asli')

      const { res, json } = await client.request('/api/profile/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: 'password-asli',
          newPassword: 'password-baru-99',
          confirmPassword: 'password-baru-99',
        }),
      })

      assert.equal(res.status, 200)
      assert.equal(json?.success, true)

      // Password baru bisa dipakai login.
      const c2 = makeClient()
      assert.equal((await c2.login(email, 'password-baru-99')).res.status, 302)

      // Password lama tidak bisa lagi.
      const c3 = makeClient()
      await c3.login(email, 'password-asli')
      assert.ok(!c3.jar.has('authjs.session-token'), 'password lama tidak boleh berlaku lagi')
    })

    it('tidak membocorkan hash atau secret di respons', async () => {
      const email = uniq('pass-bocor')
      await seedUser(email, 'password-asli')

      const client = makeClient()
      await client.login(email, 'password-asli')

      const { text } = await client.request('/api/profile/password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: 'password-asli',
          newPassword: 'password-baru-77',
          confirmPassword: 'password-baru-77',
        }),
      })

      assert.doesNotMatch(text, /\$2[aby]/, 'tidak boleh memuat bcrypt hash')
      assert.doesNotMatch(text, /NEXTAUTH_SECRET|DATABASE_URL/i)
    })
  })
})
