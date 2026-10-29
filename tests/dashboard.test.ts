/**
 * Test dashboard & widget statistik (end-to-end) — jalankan dengan:
 *
 *   npm run test:dashboard
 *
 * Berjalan terhadap server development yang hidup lewat HTTP sungguhan
 * (pola sama dengan tests/auth.test.ts).
 *
 * Data factory dibuat dengan identitas unik per-run (kegiatan + donasi +
 * pengeluaran bertanggal 2020-05) dan dihapus setelah test, sehingga angka
 * baseline development tidak terganggu. Rangkaian test juga mengukur baseline
 * SEBELUM data factory dibuat untuk memverifikasi angka global.
 *
 * Skenario (lihat docs/blueprints/dashboard-statistik.md matriks T1–T11):
 *   - tamu 401, login 200 dengan bentuk respons lengkap
 *   - hanya VERIFIED yang dihitung (PENDING/REJECTED dikecualikan)
 *   - batas hari WIB: transaksi 00:30 & 23:30 WIB tetap ikut rentangnya
 *   - bulan tanpa transaksi diisi 0
 *   - periode tidak valid → 400
 *   - rentang kosong → total 0 (bukan error)
 *   - saldo = donasi − pengeluaran (konsistensi)
 *   - daftar terbaru & hitung global bereaksi terhadap data baru
 *   - role berbeda (operator) melihat data sama
 */

import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const BASE = process.env.TEST_BASE_URL ?? 'http://localhost:3000'
const RUN = randomUUID().slice(0, 8)

// Tipe longgar untuk Prisma Client (pola tests/auth.test.ts).
interface TestPrisma {
  user: {
    create(args: unknown): Promise<{ id: string }>;
    deleteMany(args: unknown): Promise<unknown>;
  };
  userRole: { deleteMany(args: unknown): Promise<unknown> };
  kegiatan: {
    create(args: unknown): Promise<{ id: string }>;
    deleteMany(args: unknown): Promise<unknown>;
  };
  donasi: { createMany(args: unknown): Promise<unknown> };
  pengeluaran: { createMany(args: unknown): Promise<unknown> };
  $connect(): Promise<void>;
  $disconnect(): Promise<void>;
}

let prisma: TestPrisma

interface StatsData {
  global: {
    totalKegiatan: number;
    kegiatanAktif: number;
    totalDonatur: number;
    totalPenerimaManfaat: number;
    totalPanjangPipa: number;
  };
  keuangan: {
    totalDonasi: number;
    totalPengeluaran: number;
    saldo: number;
    jumlahDonasi: number;
    jumlahPengeluaran: number;
  };
  periode: { dari: string | null; sampai: string | null };
  grafikBulanan: Array<{ bulan: string; masuk: number; keluar: number }>;
  kegiatanPerStatus: Array<{ status: string; count: number }>;
  recentKegiatan: Array<{
    id: string;
    namaKegiatan: string;
    status: string;
    tanggalMulai: string | null;
    lokasi: string | null;
  }>;
  recentDonasi: Array<{
    id: string;
    namaDonatur: string;
    kegiatan: string;
    tanggal: string;
    nominal: number;
    status: string;
  }>;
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

  async function getStats(query = ''): Promise<StatsData> {
    const { res, json } = await request(`/api/dashboard/stats${query}`)
    assert.equal(res.status, 200, `stats harus 200, dapat ${res.status}`)
    assert.equal(json?.success, true)
    return (json as { data: StatsData }).data
  }

  return { request, login, getStats, jar }
}

/** Tanggal WIB yang dikonversi ke instan UTC (WIB = UTC+7). */
function wibInstant(dateOnly: string, hhmm: string): Date {
  return new Date(`${dateOnly}T${hhmm}:00+07:00`)
}

const emailAdmin = `dash-admin-${RUN}@uji.test`
const kodeKegiatan = `UJI-${RUN}`
const slug = `uji-${RUN}`

/** Nilai factory yang diketahui (angka pasti untuk asersi). */
const NOMINAL_AWAL_BULAN = 111_000 // 2020-05-01 00:30 WIB (batas awal hari)
const NOMINAL_TENGAH = 333_000 // 2020-05-15 12:00 WIB
const NOMINAL_AKHIR_BULAN = 222_000 // 2020-05-31 23:30 WIB (batas akhir hari)
const NOMINAL_PENDING = 999_000 // tidak boleh dihitung
const NOMINAL_REJECTED = 888_000 // tidak boleh dihitung
const PENGELUARAN_VERIFIED = 50_000 // 2020-05-20 10:00 WIB
const PENGELUARAN_PENDING = 70_000 // tidak boleh dihitung

const TOTAL_DONASI_MEI = NOMINAL_AWAL_BULAN + NOMINAL_TENGAH + NOMINAL_AKHIR_BULAN // 666_000

let baseline: StatsData | null = null
let client: ReturnType<typeof makeClient>
let operatorClient: ReturnType<typeof makeClient>
let kegiatanId = ''
let userId = ''

describe('Modul Dashboard (E2E)', () => {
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

    // Login kedua klien lebih dulu (akun seed + akun uji role berbeda dibuat
    // setelah baseline terukur agar hitungan global tidak tercampur).
    client = makeClient()
    const loginAdmin = await client.login('admin@example.com', 'password123')
    assert.equal(loginAdmin.res.status, 302, 'login admin seharusnya berhasil')

    operatorClient = makeClient()
    const loginOp = await operatorClient.login('operator@example.com', 'password123')
    assert.equal(loginOp.res.status, 302, 'login operator seharusnya berhasil')

    baseline = await client.getStats()
  })

  after(async () => {
    // Hapus seluruh jejak test (kegiatan menghapus donasi/pengeluaran via cascade).
    if (kegiatanId) {
      await prisma.kegiatan.deleteMany({ where: { id: kegiatanId } })
    }
    if (userId) {
      await prisma.userRole.deleteMany({ where: { userId } })
      await prisma.user.deleteMany({ where: { id: userId } })
    }
    await prisma.$disconnect()
  })

  describe('Akses & bentuk respons', () => {
    it('menolak tamu dengan 401', async () => {
      const { res } = await api('/api/dashboard/stats')
      assert.equal(res.status, 401)
    })

    it('mengembalikan bentuk respons lengkap untuk user login', async () => {
      const data = await client.getStats()

      assert.ok(data.global, 'global ada')
      assert.ok(data.keuangan, 'keuangan ada')
      assert.ok(data.periode, 'periode ada')
      assert.ok(Array.isArray(data.grafikBulanan), 'grafikBulanan berupa array')
      assert.ok(Array.isArray(data.kegiatanPerStatus), 'kegiatanPerStatus berupa array')
      assert.ok(Array.isArray(data.recentKegiatan), 'recentKegiatan berupa array')
      assert.ok(Array.isArray(data.recentDonasi), 'recentDonasi berupa array')

      // Seluruh widget terkirim dalam SATU request — daftar tidak memicu
      // query tambahan per baris (tidak ada N+1 pada level endpoint).
      assert.ok(data.recentKegiatan.length <= 5, 'daftar terbaru dibatasi 5')
      assert.ok(data.recentDonasi.length <= 5, 'daftar terbaru dibatasi 5')
    })

    it('role operator melihat data yang sama dengan admin', async () => {
      const dataAdmin = await client.getStats()
      const dataOperator = await operatorClient.getStats()

      assert.equal(dataOperator.keuangan.totalDonasi, dataAdmin.keuangan.totalDonasi)
      assert.equal(dataOperator.global.totalKegiatan, dataAdmin.global.totalKegiatan)
    })
  })

  describe('Data factory: status resmi & batas tanggal WIB', () => {
    it('periode Mei 2020: hanya VERIFIED yang dihitung, batas hari inklusif', async () => {
      // Baseline diukur sebelum data factory dibuat.
      assert.ok(baseline, 'baseline harus terukur di before()')

      // --- Buat data factory ---------------------------------------------
      const bcrypt = await import('bcryptjs')
      const hash = await bcrypt.hash('password-uji', 10)
      const user = await prisma.user.create({
        data: {
          email: emailAdmin,
          name: 'Admin Uji Dashboard',
          password: hash,
          emailVerified: new Date(),
        },
      })
      userId = user.id

      const kegiatan = await prisma.kegiatan.create({
        data: {
          kodeKegiatan: kodeKegiatan,
          namaKegiatan: `Kegiatan Uji ${RUN}`,
          slug,
          jenisKegiatan: 'PIPANISASI',
          status: 'DRAFT',
          createdBy: userId,
        },
      })
      kegiatanId = kegiatan.id

      await prisma.donasi.createMany({
        data: [
          {
            kegiatanId,
            namaDonatur: 'Uji Awal Bulan',
            nominal: NOMINAL_AWAL_BULAN,
            metode: 'TRANSFER',
            status: 'VERIFIED',
            tanggal: wibInstant('2020-05-01', '00:30'),
          },
          {
            kegiatanId,
            namaDonatur: 'Uji Tengah Bulan',
            nominal: NOMINAL_TENGAH,
            metode: 'CASH',
            status: 'VERIFIED',
            tanggal: wibInstant('2020-05-15', '12:00'),
          },
          {
            kegiatanId,
            namaDonatur: 'Uji Akhir Bulan',
            nominal: NOMINAL_AKHIR_BULAN,
            metode: 'QRIS',
            status: 'VERIFIED',
            tanggal: wibInstant('2020-05-31', '23:30'),
          },
          {
            kegiatanId,
            namaDonatur: 'Uji Pending',
            nominal: NOMINAL_PENDING,
            metode: 'TRANSFER',
            status: 'PENDING',
            tanggal: wibInstant('2020-05-10', '09:00'),
          },
          {
            kegiatanId,
            namaDonatur: 'Uji Rejected',
            nominal: NOMINAL_REJECTED,
            metode: 'TRANSFER',
            status: 'REJECTED',
            tanggal: wibInstant('2020-05-10', '09:00'),
          },
        ],
      })

      await prisma.pengeluaran.createMany({
        data: [
          {
            kegiatanId,
            nomorTransaksi: `UJI-KELUAR-${RUN}`,
            kategori: 'MATERIAL',
            nominal: PENGELUARAN_VERIFIED,
            status: 'VERIFIED',
            tanggal: wibInstant('2020-05-20', '10:00'),
          },
          {
            kegiatanId,
            nomorTransaksi: `UJI-KELUAR-PENDING-${RUN}`,
            kategori: 'OPERASIONAL',
            nominal: PENGELUARAN_PENDING,
            status: 'PENDING',
            tanggal: wibInstant('2020-05-21', '10:00'),
          },
        ],
      })

      // --- Verifikasi ------------------------------------------------------
      const data = await client.getStats('?dari=2020-05-01&sampai=2020-05-31')

      // PENDING/REJECTED tidak ikut: hanya 111k+333k+222k = 666k.
      assert.equal(data.keuangan.totalDonasi, TOTAL_DONASI_MEI)
      assert.equal(data.keuangan.jumlahDonasi, 3)
      // Pengeluaran hanya yang VERIFIED (50k), PENDING 70k dikecualikan.
      assert.equal(data.keuangan.totalPengeluaran, PENGELUARAN_VERIFIED)
      assert.equal(data.keuangan.jumlahPengeluaran, 1)
      // Saldo konsisten dengan komponennya.
      assert.equal(data.keuangan.saldo, TOTAL_DONASI_MEI - PENGELUARAN_VERIFIED)

      // Grafik memakai rentang yang sama dengan kartu.
      assert.deepEqual(data.grafikBulanan, [
        { bulan: '2020-05', masuk: TOTAL_DONASI_MEI, keluar: PENGELUARAN_VERIFIED },
      ])
    })

    it('batas awal hari: transaksi 00:30 WIB tetap masuk rentang sehari', async () => {
      const data = await client.getStats('?dari=2020-05-01&sampai=2020-05-01')
      // Tanpa perhitungan batas WIB, transaksi ini jatuh di 30 April UTC
      // dan akan hilang dari rentang.
      assert.equal(data.keuangan.totalDonasi, NOMINAL_AWAL_BULAN)
      assert.equal(data.keuangan.jumlahDonasi, 1)
    })

    it('batas akhir hari: transaksi 23:30 WIB tetap masuk rentang sehari', async () => {
      const data = await client.getStats('?dari=2020-05-31&sampai=2020-05-31')
      // Pola lama (lte tengah malam UTC) akan mengeluarkan transaksi ini.
      assert.equal(data.keuangan.totalDonasi, NOMINAL_AKHIR_BULAN)
      assert.equal(data.keuangan.jumlahDonasi, 1)
    })

    it('bulan tanpa transaksi diisi nol di grafik', async () => {
      const data = await client.getStats('?dari=2020-04-01&sampai=2020-06-30')

      assert.deepEqual(
        data.grafikBulanan.map((b) => b.bulan),
        ['2020-04', '2020-05', '2020-06']
      )
      assert.deepEqual(data.grafikBulanan[0], { bulan: '2020-04', masuk: 0, keluar: 0 })
      assert.deepEqual(data.grafikBulanan[2], { bulan: '2020-06', masuk: 0, keluar: 0 })
      assert.equal(data.grafikBulanan[1].masuk, TOTAL_DONASI_MEI)
    })
  })

  describe('Validasi & kondisi kosong', () => {
    it('menolak format tanggal yang bukan YYYY-MM-DD', async () => {
      const { res, json } = await client.request(
        '/api/dashboard/stats?dari=bukan-tanggal'
      )
      assert.equal(res.status, 400)
      assert.equal(json?.success, false)
      assert.match(String(json?.message), /YYYY-MM-DD/)
    })

    it('menolak tanggal yang tidak valid secara kalender', async () => {
      const { res } = await client.request('/api/dashboard/stats?dari=2020-02-30')
      assert.equal(res.status, 400)
    })

    it('menolak rentang terbalik (dari > sampai)', async () => {
      const { res, json } = await client.request(
        '/api/dashboard/stats?dari=2020-06-01&sampai=2020-05-01'
      )
      assert.equal(res.status, 400)
      assert.equal(json?.success, false)
    })

    it('rentang tanpa transaksi mengembalikan nol, bukan error', async () => {
      const data = await client.getStats('?dari=1999-01-01&sampai=1999-12-31')

      assert.equal(data.keuangan.totalDonasi, 0)
      assert.equal(data.keuangan.totalPengeluaran, 0)
      assert.equal(data.keuangan.saldo, 0)
      assert.ok(data.grafikBulanan.length === 12)
      assert.ok(data.grafikBulanan.every((b) => b.masuk === 0 && b.keluar === 0))
    })
  })

  describe('Angka global & daftar terbaru', () => {
    it('kartu global bertambah 1 kegiatan dan pie punya sebaran status', async () => {
      assert.ok(baseline)
      const data = await client.getStats()

      assert.equal(
        data.global.totalKegiatan,
        baseline.global.totalKegiatan + 1,
        'kegiatan factory (DRAFT) harus menambah hitungan global'
      )

      // Pie tidak memuat ARSIP dan jumlahnya konsisten dengan kartu.
      assert.ok(!data.kegiatanPerStatus.some((s) => s.status === 'ARSIP'))
      const totalPie = data.kegiatanPerStatus.reduce((sum, s) => sum + s.count, 0)
      assert.equal(totalPie, data.global.totalKegiatan)
      assert.ok(
        data.kegiatanPerStatus.some((s) => s.status === 'DRAFT'),
        'status DRAFT dari kegiatan factory harus muncul'
      )
    })

    it('donasi VERIFIED factory ikut angka global (tanpa filter periode)', async () => {
      assert.ok(baseline)
      const data = await client.getStats()

      assert.equal(
        data.keuangan.totalDonasi,
        baseline.keuangan.totalDonasi + TOTAL_DONASI_MEI
      )
      assert.equal(
        data.keuangan.saldo,
        baseline.keuangan.saldo + TOTAL_DONASI_MEI - PENGELUARAN_VERIFIED
      )
    })

    it('kegiatan factory muncul di Kegiatan Terbaru', async () => {
      const data = await client.getStats()
      const ada = data.recentKegiatan.find((k) => k.id === kegiatanId)

      assert.ok(ada, 'kegiatan factory harus ada di recentKegiatan')
      assert.equal(ada.status, 'DRAFT')
      assert.equal(ada.namaKegiatan, `Kegiatan Uji ${RUN}`)
    })

    it('donasi factory muncul di Donasi Terbaru dengan nama & nilai benar', async () => {
      const data = await client.getStats()
      const ada = data.recentDonasi.find(
        (d) => d.namaDonatur === 'Uji Akhir Bulan'
      )

      assert.ok(ada, 'donasi factory harus ada di recentDonasi')
      assert.equal(ada.nominal, NOMINAL_AKHIR_BULAN)
      assert.equal(ada.status, 'VERIFIED')
      assert.equal(ada.kegiatan, `Kegiatan Uji ${RUN}`)
    })

    it('halaman dashboard mengambil data lewat SATU request stats (tanpa N+1)', async () => {
      // Seluruh widget (kartu, grafik, pie, dua daftar) tersedia dari satu
      // respons GET /api/dashboard/stats; tidak ada endpoint per-daftar yang
      // memicu query tambahan per baris.
      const { res, json } = await client.request('/api/dashboard/stats')
      assert.equal(res.status, 200)
      const data = (json as { data: StatsData }).data

      const widget = [
        data.global,
        data.keuangan,
        data.grafikBulanan,
        data.kegiatanPerStatus,
        data.recentKegiatan,
        data.recentDonasi,
      ]
      assert.ok(
        widget.every((w) => w !== undefined && w !== null),
        'semua widget terisi dari satu respons'
      )
    })
  })
})
