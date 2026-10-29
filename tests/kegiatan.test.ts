/**
 * Test modul Data Kegiatan (end-to-end) — jalankan dengan:
 *
 *   npm run test:kegiatan
 *
 * Berjalan terhadap server development yang hidup lewat HTTP sungguhan
 * (pola sama dengan tests/auth.test.ts dan tests/dashboard.test.ts).
 *
 * Seluruh data factory memakai identitas unik per-run (prefix nama) dan
 * dihapus setelah test, sehingga data seed development tidak terganggu.
 *
 * Skenario (docs/blueprints/data-kegiatan.md matriks T1–T11):
 *   - tamu 401 untuk seluruh method; operator 403 untuk tulis; admin boleh
 *   - create sukses: kode/slug tergenerate, DRAFT default, createdBy sesi
 *   - validasi server: nama/jenis/status/tanggal/angka → 400
 *   - slug & kode unik tahan-race (4 create serentak), slug stabil (PUT)
 *   - list: search, filter status/jenis/lokasi/tanggal, sort whitelist, pagination
 *   - ARSIP tersembunyi dari daftar aktif, muncul dengan status=ARSIP
 *   - arsip mempertahankan relasi (donasi tetap ada); pemulihan oleh admin
 *   - detail: 404 id asing; relasi dibatasi + _count
 */

import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const BASE = process.env.TEST_BASE_URL ?? 'http://localhost:3000'
const RUN = randomUUID().slice(0, 8)

const NAMA_PREFIX = `Uji Kegiatan ${RUN}`
const lokasiUji = `Lokasi Uji ${RUN}`

interface TestPrisma {
  user: { findUnique(args: unknown): Promise<{ id: string } | null> }
  donasi: {
    createMany(args: unknown): Promise<unknown>
    count(args: unknown): Promise<number>
    deleteMany(args: unknown): Promise<unknown>
  }
  kegiatan: { deleteMany(args: unknown): Promise<unknown> }
  $connect(): Promise<void>
  $disconnect(): Promise<void>
}

let prisma: TestPrisma

interface ListResponse {
  success: boolean
  data: Array<Record<string, unknown>>
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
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

/** Klien HTTP yang membawa cookie sesi. */
function makeClient() {
  const jar = new Map<string, string>()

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

  async function createKegiatan(payload: Record<string, unknown>) {
    return request('/api/kegiatan', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }

  async function getList(query = ''): Promise<ListResponse> {
    const { res, json } = await request(`/api/kegiatan${query}`)
    assert.equal(res.status, 200, `list harus 200, dapat ${res.status}`)
    return json as unknown as ListResponse
  }

  return { request, login, createKegiatan, getList }
}

let admin: ReturnType<typeof makeClient>
let operator: ReturnType<typeof makeClient>
let adminUserId = ''
/** Kegiatan buatan yang harus ikut dibersihkan (id dilacak saat test berjalan). */
const dibuatSelamaTest: string[] = []

function catatId(id: string) {
  dibuatSelamaTest.push(id)
}

describe('Modul Data Kegiatan (E2E)', () => {
  before(async () => {
    const { PrismaClient } = await import('@prisma/client')
    prisma = new PrismaClient() as unknown as TestPrisma
    await prisma.$connect()

    const res = await fetch(`${BASE}/auth/login`)
    if (!res.ok) {
      throw new Error(
        `Server di ${BASE} tidak merespons (status ${res.status}). Jalankan \`npm run dev\` terlebih dahulu.`
      )
    }

    admin = makeClient()
    const loginAdmin = await admin.login('admin@example.com', 'password123')
    assert.equal(loginAdmin.res.status, 302, 'login admin seharusnya berhasil')

    operator = makeClient()
    const loginOp = await operator.login('operator@example.com', 'password123')
    assert.equal(loginOp.res.status, 302, 'login operator seharusnya berhasil')

    const adminUser = await prisma.user.findUnique({ where: { email: 'admin@example.com' } })
    assert.ok(adminUser, 'user admin seed harus ada')
    adminUserId = adminUser.id
  })

  after(async () => {
    await prisma.donasi.deleteMany({
      where: { namaDonatur: { startsWith: `Uji Donasi ${RUN}` } },
    })
    await prisma.kegiatan.deleteMany({
      where: { namaKegiatan: { startsWith: NAMA_PREFIX } },
    })
    await prisma.$disconnect()
  })

  describe('Otorisasi (T1–T2)', () => {
    it('tamu ditolak 401 pada seluruh method', async () => {
      const idAsing = randomUUID()
      const checks = await Promise.all([
        api('/api/kegiatan'),
        api(`/api/kegiatan/${idAsing}`),
        api('/api/kegiatan', { method: 'POST', body: '{}' }),
        api(`/api/kegiatan/${idAsing}`, { method: 'PUT', body: '{}' }),
        api(`/api/kegiatan/${idAsing}`, { method: 'DELETE' }),
      ])
      for (const { res } of checks) {
        assert.equal(res.status, 401)
      }
    })

    it('operator ditolak 403 untuk tulis (POST/PUT/DELETE)', async () => {
      const created = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Gate`,
        jenisKegiatan: 'PIPANISASI',
      })
      assert.equal(created.res.status, 201)
      const id = (created.json as { data: { id: string } }).data.id
      catatId(id)

      const postOp = await operator.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Ditolak`,
        jenisKegiatan: 'PIPANISASI',
      })
      assert.equal(postOp.res.status, 403)

      const putOp = await operator.request(`/api/kegiatan/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ lokasi: 'tidak boleh' }),
      })
      assert.equal(putOp.res.status, 403)

      const delOp = await operator.request(`/api/kegiatan/${id}`, { method: 'DELETE' })
      assert.equal(delOp.res.status, 403)

      // Record tidak berubah oleh percobaan operator.
      const { json } = await admin.request(`/api/kegiatan/${id}`)
      const data = (json as { data: { lokasi: string | null } }).data
      assert.notEqual(data.lokasi, 'tidak boleh')
    })
  })

  describe('Create & validasi server (T3–T4)', () => {
    it('create sukses: kode/slug tergenerate, DRAFT default, createdBy dari sesi', async () => {
      const res = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Pertama`,
        jenisKegiatan: 'PIPANISASI',
        lokasi: lokasiUji,
        tanggalMulai: '2026-06-01',
        tanggalSelesai: '2026-06-15',
        targetDana: 50000000,
      })
      assert.equal(res.res.status, 201)
      const data = (res.json as { data: Record<string, unknown> }).data
      catatId(String(data.id))

      assert.match(String(data.kodeKegiatan), /^KG-\d{6}$/)
      assert.equal(data.slug, `uji-kegiatan-${RUN.toLowerCase()}-pertama`)
      assert.equal(data.status, 'DRAFT')
      assert.equal(data.createdBy, adminUserId)
      assert.equal(data.tanggalMulai, '2026-06-01T00:00:00.000Z')
    })

    it('menolak nama kosong, jenis invalid, status invalid → 400', async () => {
      const tanpaNama = await admin.createKegiatan({
        namaKegiatan: '   ',
        jenisKegiatan: 'PIPANISASI',
      })
      assert.equal(tanpaNama.res.status, 400)

      // Jenis dari constants lama yang tidak ada di enum Prisma.
      const jenisInvalid = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Jenis`,
        jenisKegiatan: 'KEAGAMAAN',
      })
      assert.equal(jenisInvalid.res.status, 400)
      assert.match(String((jenisInvalid.json as { message?: string }).message), /Jenis kegiatan/i)

      const statusInvalid = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Status`,
        jenisKegiatan: 'PIPANISASI',
        status: 'AKTIF',
      })
      assert.equal(statusInvalid.res.status, 400)
    })

    it('menolak tanggal selesai lebih awal & angka negatif → 400', async () => {
      const tanggal = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Tanggal`,
        jenisKegiatan: 'PIPANISASI',
        tanggalMulai: '2026-06-10',
        tanggalSelesai: '2026-06-01',
      })
      assert.equal(tanggal.res.status, 400)
      assert.match(
        String((tanggal.json as { message?: string }).message),
        /Tanggal selesai/i
      )

      const negatif = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Negatif`,
        jenisKegiatan: 'PIPANISASI',
        targetDana: -1000,
      })
      assert.equal(negatif.res.status, 400)
    })
  })

  describe('Slug & kode unik, stabilitas (T5–T6)', () => {
    it('dua create nama sama menghasilkan slug berbeda', async () => {
      const a = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Slugdupe`,
        jenisKegiatan: 'SUMUR',
      })
      const b = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Slugdupe`,
        jenisKegiatan: 'SUMUR',
      })
      assert.equal(a.res.status, 201)
      assert.equal(b.res.status, 201)
      const dataA = (a.json as { data: { id: string; slug: string } }).data
      const dataB = (b.json as { data: { id: string; slug: string } }).data
      catatId(dataA.id)
      catatId(dataB.id)
      assert.notEqual(dataA.slug, dataB.slug)
    })

    it('4 create serentak nama sama: semua sukses, slug & kode unik (T7 race)', async () => {
      const hasil = await Promise.all(
        [1, 2, 3, 4].map(() =>
          admin.createKegiatan({
            namaKegiatan: `${NAMA_PREFIX} Serentak`,
            jenisKegiatan: 'AIR_BERSIH',
          })
        )
      )
      const slugs = new Set<string>()
      const kodes = new Set<string>()
      for (const h of hasil) {
        assert.equal(h.res.status, 201, 'create serentak tidak boleh gagal')
        const data = (h.json as { data: { id: string; slug: string; kodeKegiatan: string } }).data
        catatId(data.id)
        slugs.add(data.slug)
        kodes.add(data.kodeKegiatan)
      }
      assert.equal(slugs.size, 4, 'slug harus unik semua')
      assert.equal(kodes.size, 4, 'kode harus unik semua')
    })

    it('PUT mengganti nama tidak mengubah slug & kode (stabil)', async () => {
      const created = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Stabil`,
        jenisKegiatan: 'SOSIAL',
      })
      const data = (created.json as { data: { id: string; slug: string; kodeKegiatan: string } }).data
      catatId(data.id)

      const put = await admin.request(`/api/kegiatan/${data.id}`, {
        method: 'PUT',
        body: JSON.stringify({ namaKegiatan: `${NAMA_PREFIX} Stabil Diubah` }),
      })
      assert.equal(put.res.status, 200)
      const updated = (put.json as { data: { slug: string; kodeKegiatan: string; namaKegiatan: string } }).data
      assert.equal(updated.slug, data.slug, 'slug harus stabil')
      assert.equal(updated.kodeKegiatan, data.kodeKegiatan, 'kode harus stabil')
      assert.match(updated.namaKegiatan, /Diubah$/)
    })
  })

  describe('List: search, filter, sort, pagination (T7)', () => {
    it('search menemukan kegiatan berdasarkan nama', async () => {
      const list = await admin.getList(`?search=${encodeURIComponent(NAMA_PREFIX + ' Pertama')}`)
      assert.ok(list.data.length >= 1)
      assert.ok(list.data.every((k) => String(k.namaKegiatan).includes(NAMA_PREFIX)))
    })

    it('filter jenis, lokasi, dan status bekerja di server', async () => {
      const jenis = await admin.getList(`?jenisKegiatan=SUMUR&search=${encodeURIComponent(NAMA_PREFIX)}`)
      assert.ok(jenis.data.length >= 1)
      assert.ok(jenis.data.every((k) => k.jenisKegiatan === 'SUMUR'))

      const lokasi = await admin.getList(`?lokasi=${encodeURIComponent(lokasiUji)}`)
      assert.ok(lokasi.data.length >= 1)
      assert.ok(lokasi.data.every((k) => String(k.lokasi).includes('Lokasi Uji')))

      const status = await admin.getList('?status=DRAFT&limit=100')
      assert.ok(status.data.every((k) => k.status === 'DRAFT'))
    })

    it('filter tanggal (createdAt, batas hari WIB) menyaring dengan benar', async () => {
      const hariIni = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const ada = await admin.getList(
        `?dariTanggal=${hariIni}&sampaiTanggal=${hariIni}&search=${encodeURIComponent(NAMA_PREFIX)}`
      )
      assert.ok(ada.data.length >= 1, 'kegiatan yang baru dibuat harus masuk rentang hari ini')

      const kosong = await admin.getList('?dariTanggal=1999-01-01&sampaiTanggal=1999-12-31&limit=100')
      assert.ok(
        kosong.data.every((k) => !String(k.namaKegiatan).startsWith(NAMA_PREFIX)),
        'kegiatan uji tidak boleh muncul pada rentang 1999'
      )
    })

    it('sort whitelist bekerja; sortBy tak dikenal diabaikan (bukan 500)', async () => {
      const az = await admin.getList('?sortBy=namaKegiatan&sortOrder=asc&limit=100')
      const nama = az.data.map((k) => String(k.namaKegiatan))
      assert.deepEqual(nama, [...nama].sort())

      const inj = await admin.request(
        '/api/kegiatan?sortBy=id)%20--%20x&sortOrder=asc'
      )
      assert.equal(inj.res.status, 200, 'sortBy tak dikenal harus jatuh ke default, bukan 500')

      const order = await admin.request('/api/kegiatan?sortOrder=sideways')
      assert.equal(order.res.status, 200, 'sortOrder tak dikenal harus jatuh ke default')
    })

    it('pagination membagi hasil dengan benar', async () => {
      const hal1 = await admin.getList('?limit=1&page=1')
      const hal2 = await admin.getList('?limit=1&page=2')
      assert.equal(hal1.pagination.limit, 1)
      assert.ok(hal1.pagination.totalPages >= 2, 'total data uji + seed harus > 1')
      if (hal1.data.length === 1 && hal2.data.length === 1) {
        assert.notEqual(hal1.data[0].id, hal2.data[0].id)
      }
    })

    it('limit besar dibatasi maksimal 100 (bukan unlimited)', async () => {
      const res = await admin.request('/api/kegiatan?limit=99999')
      assert.equal(res.res.status, 200)
      const json = res.json as unknown as ListResponse
      assert.equal(json.pagination.limit, 10)
    })
  })

  describe('Arsip & pemulihan (T8–T10)', () => {
    let kegiatanBerelasiId = ''

    it('ARSIP tersembunyi dari daftar aktif, muncul dengan status=ARSIP', async () => {
      const created = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} UntukArsip`,
        jenisKegiatan: 'PIPANISASI',
      })
      const id = (created.json as { data: { id: string } }).data.id
      catatId(id)
      kegiatanBerelasiId = id

      // Sebelum arsip: tampil di daftar aktif.
      const aktif = await admin.getList(`?search=${encodeURIComponent(NAMA_PREFIX + ' UntukArsip')}`)
      assert.ok(aktif.data.some((k) => k.id === id))

      // Arsipkan (admin).
      const del = await admin.request(`/api/kegiatan/${id}`, { method: 'DELETE' })
      assert.equal(del.res.status, 200)

      // Tidak lagi di daftar aktif...
      const setelahAktif = await admin.getList(`?search=${encodeURIComponent(NAMA_PREFIX + ' UntukArsip')}`)
      assert.ok(!setelahAktif.data.some((k) => k.id === id), 'ARSIP harus tersembunyi dari daftar aktif')

      // ...tapi tampil pada filter arsip.
      const arsip = await admin.getList(`?status=ARSIP&search=${encodeURIComponent(NAMA_PREFIX + ' UntukArsip')}`)
      assert.ok(arsip.data.some((k) => k.id === id))
    })

    it('arsip tidak menghapus relasi: donasi pada kegiatan tetap ada (T11)', async () => {
      // Relasi dibuat via Prisma (modul donasi bukan scope modul ini).
      await prisma.donasi.createMany({
        data: [
          {
            kegiatanId: kegiatanBerelasiId,
            namaDonatur: `Uji Donasi ${RUN} A`,
            nominal: 123000,
            metode: 'CASH',
            status: 'VERIFIED',
            tanggal: new Date('2026-06-05T03:00:00Z'),
          },
          {
            kegiatanId: kegiatanBerelasiId,
            namaDonatur: `Uji Donasi ${RUN} B`,
            nominal: 456000,
            metode: 'TRANSFER',
            status: 'PENDING',
            tanggal: new Date('2026-06-06T03:00:00Z'),
          },
        ],
      })

      // Kegiatan sudah ARSIP dari test sebelumnya; kedua donasi tetap hidup.
      const jumlah = await prisma.donasi.count({
        where: { namaDonatur: { startsWith: `Uji Donasi ${RUN}` } },
      })
      assert.equal(jumlah, 2, 'donasi tidak boleh ikut terhapus saat pengarsipan')
    })

    it('pemulihan: admin mengeluarkan dari arsip; operator ditolak 403', async () => {
      const id = kegiatanBerelasiId

      const opRestore = await operator.request(`/api/kegiatan/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'DRAFT' }),
      })
      assert.equal(opRestore.res.status, 403)

      const adminRestore = await admin.request(`/api/kegiatan/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'PELAKSANAAN' }),
      })
      assert.equal(adminRestore.res.status, 200)
      const data = (adminRestore.json as { data: { status: string } }).data
      assert.equal(data.status, 'PELAKSANAAN')

      // Kembali terlihat di daftar aktif.
      const aktif = await admin.getList(`?search=${encodeURIComponent(NAMA_PREFIX + ' UntukArsip')}`)
      assert.ok(aktif.data.some((k) => k.id === id))
    })
  })

  describe('Detail kegiatan (T11)', () => {
    it('404 untuk id yang tidak ada', async () => {
      const { res, json } = await admin.request(`/api/kegiatan/${randomUUID()}`)
      assert.equal(res.status, 404)
      assert.equal((json as { success?: boolean }).success, false)
    })

    it('detail membatasi relasi transaksi + _count total', async () => {
      const created = await admin.createKegiatan({
        namaKegiatan: `${NAMA_PREFIX} Detail`,
        jenisKegiatan: 'PIPANISASI',
      })
      const id = (created.json as { data: { id: string } }).data.id
      catatId(id)

      // 12 donasi agar melampaui batas 10 entri pada detail.
      await prisma.donasi.createMany({
        data: Array.from({ length: 12 }, (_, i) => ({
          kegiatanId: id,
          namaDonatur: `Uji Donasi ${RUN} D${i}`,
          nominal: 1000 * (i + 1),
          metode: 'CASH' as const,
          status: 'VERIFIED' as const,
          tanggal: new Date(Date.UTC(2026, 5, 1 + i)),
        })),
      })

      const { res, json } = await admin.request(`/api/kegiatan/${id}`)
      assert.equal(res.status, 200)
      const data = (json as {
        data: {
          donasis: unknown[]
          _count: { donasis: number }
          creator?: unknown
          proposals: unknown[]
        }
      }).data

      assert.equal(data._count.donasis, 12, '_count harus menghitung semua relasi')
      assert.ok(data.donasis.length <= 10, 'daftar relasi dibatasi 10 entri')
      assert.equal(data.creator, undefined, 'creator tidak dikirim (tidak dipakai UI)')
      assert.ok(Array.isArray(data.proposals))
    })
  })
})
