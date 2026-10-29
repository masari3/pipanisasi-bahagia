import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'

/**
 * Statistik dashboard.
 *
 * Rumus bisnis & pembagian angka global vs periode ada di
 * docs/blueprints/dashboard-statistik.md. Aturan kunci:
 * - Hanya transaksi berstatus VERIFIED yang dihitung (konsisten dengan
 *   modul laporan/keuangan); PENDING/REJECTED tidak ikut.
 * - `dari`/`sampai` (opsional, YYYY-MM-DD) membatasi kartu keuangan dan
 *   grafik batang dengan rentang yang sama. Batas hari dalam WIB (UTC+7):
 *   hari `dari` inklusif sejak 00:00 WIB, hari `sampai` inklusif sampai 24:00
 *   WIB (dihitung sebagai batas eksklusif hari berikutnya) agar tidak ada
 *   transaksi yang hilang di ujung rentang.
 * - Bucket grafik memakai kalender WIB, dan bulan tanpa transaksi diisi 0.
 */

const WIB_ISO = '+07:00'
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/
/** Batas jumlah bulan pada satu respons grafik (payload tetap kecil). */
const MAX_CHART_MONTHS = 60
/** Jendela default grafik bila tanpa filter periode. */
const DEFAULT_CHART_MONTHS = 12

const recentKegiatanSelect = {
  id: true,
  namaKegiatan: true,
  status: true,
  tanggalMulai: true,
  lokasi: true,
} as const

const recentDonasiSelect = {
  id: true,
  namaDonatur: true,
  tanggal: true,
  nominal: true,
  status: true,
  kegiatan: { select: { namaKegiatan: true } },
  donatur: { select: { nama: true } },
} as const

/** Validasi YYYY-MM-DD ketat: format dan kesesuaian hari harus benar. */
function isDateOnly(value: string): boolean {
  if (!DATE_ONLY_RE.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const probe = new Date(Date.UTC(y, m - 1, d))
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === m - 1 &&
    probe.getUTCDate() === d
  )
}

/** Tengah malam WIB (00:00:00+07:00) dari tanggal YYYY-MM-DD. */
function wibStartOfDay(dateOnly: string): Date {
  return new Date(`${dateOnly}T00:00:00${WIB_ISO}`)
}

/** Tanggal YYYY-MM-DD pada hari berikutnya (aritmetika bagian tanggal). */
function nextDateOnly(dateOnly: string): string {
  const [y, m, d] = dateOnly.split('-').map(Number)
  const next = new Date(Date.UTC(y, m - 1, d + 1))
  return next.toISOString().slice(0, 10)
}

/** Tanggal YYYY-MM-DD sekarang menurut kalender WIB. */
function wibToday(): string {
  return new Date(Date.now() + WIB_OFFSET_MS).toISOString().slice(0, 10)
}

/** Tambah `n` bulan pada kunci bulan YYYY-MM. */
function addMonths(monthKey: string, n: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)
}

/** Bulan (kunci YYYY-MM) dari tanggal YYYY-MM-DD. */
function monthOf(dateOnly: string): string {
  return dateOnly.slice(0, 7)
}

/** Instan 00:00 WIB hari pertama sebuah bulan (kunci YYYY-MM). */
function firstDayWibMonth(monthKey: string): Date {
  return wibStartOfDay(`${monthKey}-01`)
}

/**
 * Daftar kunci bulan dari `from` sampai `to` (inklusif).
 * Rentang lebih panjang dari MAX_CHART_MONTHS dipotong ke bulan-bulan
 * terakhir agar payload tetap kecil.
 */
function monthRange(from: string, to: string): string[] {
  if (from > to) return []
  let start = from
  if (addMonths(start, MAX_CHART_MONTHS - 1) < to) {
    start = addMonths(to, -(MAX_CHART_MONTHS - 1))
  }

  const months: string[] = []
  let cursor = start
  while (cursor <= to && months.length < MAX_CHART_MONTHS) {
    months.push(cursor)
    cursor = addMonths(cursor, 1)
  }
  return months
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json(
        { success: false, data: null, message: 'Unauthorized', error: 'Authentication required' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const dari = searchParams.get('dari') || ''
    const sampai = searchParams.get('sampai') || ''

    // Validasi periode di server.
    for (const [nama, nilai] of [['dari', dari], ['sampai', sampai]] as const) {
      if (nilai && !isDateOnly(nilai)) {
        return NextResponse.json(
          {
            success: false,
            data: null,
            message: `Format tanggal ${nama} harus YYYY-MM-DD dan merupakan tanggal valid.`,
            error: 'Validation error',
          },
          { status: 400 }
        )
      }
    }
    if (dari && sampai && dari > sampai) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: 'Tanggal mulai tidak boleh melebihi tanggal akhir.',
          error: 'Validation error',
        },
        { status: 400 }
      )
    }

    const today = wibToday()

    // --- Rentang kartu keuangan (batas hari WIB; akhir eksklusif) ---------
    const periodeTanggal: { gte?: Date; lt?: Date } = {}
    if (dari) periodeTanggal.gte = wibStartOfDay(dari)
    if (sampai) periodeTanggal.lt = wibStartOfDay(nextDateOnly(sampai))
    const terfilter = Boolean(dari || sampai)

    // --- Jendela grafik ---------------------------------------------------
    // dari diberikan → mulai bulan `dari`; hanya sampai → 12 bulan berakhir
    // bulan `sampai`; tanpa parameter → seluruh riwayat transaksi VERIFIED
    // (dibatasi MAX_CHART_MONTHS bulan terakhir).
    const endMonth = sampai ? monthOf(sampai) : monthOf(today)
    const startMonthFixed = dari
      ? monthOf(dari)
      : sampai
        ? addMonths(endMonth, -(DEFAULT_CHART_MONTHS - 1))
        : null

    // Batas bawah SQL mengikuti jendela grafik; tanpa parameter = tanpa
    // batas bawah agar transaksi terlama pun ikut terbaca.
    const sqlGte = startMonthFixed ? firstDayWibMonth(startMonthFixed) : null
    const sqlLt = firstDayWibMonth(addMonths(endMonth, 1))

    const [
      totalKegiatan,
      kegiatanAktif,
      totalDonatur,
      kegiatanManfaat,
      kegiatanPerStatusRaw,
      recentKegiatan,
      donasiPeriode,
      pengeluaranPeriode,
      donasiPerBulan,
      pengeluaranPerBulan,
      recentDonasi,
    ] = await Promise.all([
      prisma.kegiatan.count({ where: { status: { not: 'ARSIP' } } }),
      // Array inline agar tervalidasi tipografi enum StatusKegiatan oleh Prisma.
      prisma.kegiatan.count({
        where: { status: { in: ['PROPOSAL', 'PENGGALANGAN_DANA', 'PELAKSANAAN'] } },
      }),
      prisma.donatur.count(),
      prisma.kegiatan.aggregate({
        where: { status: 'SELESAI' },
        _sum: { jumlahPenerimaManfaat: true, panjangPipa: true },
      }),
      prisma.kegiatan.groupBy({
        by: ['status'],
        _count: { id: true },
        where: { status: { not: 'ARSIP' } },
      }),
      // ARSIP dikecualikan, konsisten dengan kartu "Total Kegiatan".
      prisma.kegiatan.findMany({
        where: { status: { not: 'ARSIP' } },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: recentKegiatanSelect,
      }),

      prisma.donasi.aggregate({
        where: {
          status: 'VERIFIED',
          ...(terfilter ? { tanggal: periodeTanggal } : {}),
        },
        _sum: { nominal: true },
        _count: { _all: true },
      }),
      prisma.pengeluaran.aggregate({
        where: {
          status: 'VERIFIED',
          ...(terfilter ? { tanggal: periodeTanggal } : {}),
        },
        _sum: { nominal: true },
        _count: { _all: true },
      }),

      // Bucket bulan memakai kalender WIB (AT TIME ZONE 'Asia/Jakarta'),
      // bukan bulan UTC, agar transaksi dini hari WIB tidak pindah bulan.
      // Kolom `tanggal` adalah timestamp naive berisi UTC (konvensi Prisma);
      // Prisma $queryRaw mengirim parameter Date sebagai timestamptz, jadi
      // sisi kiri dinormalkan dengan AT TIME ZONE 'UTC' agar perbandingan
      // satu tipe dan tidak salah baca oleh TimeZone session database.
      prisma.$queryRaw<Array<{ bulan: string; total: unknown }>>`
        SELECT
          TO_CHAR((d."tanggal" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS bulan,
          COALESCE(SUM(d.nominal), 0) AS total
        FROM donasis d
        WHERE d.status = 'VERIFIED'
          AND (${sqlGte}::timestamptz IS NULL OR (d."tanggal" AT TIME ZONE 'UTC') >= ${sqlGte})
          AND (d."tanggal" AT TIME ZONE 'UTC') < ${sqlLt}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
      prisma.$queryRaw<Array<{ bulan: string; total: unknown }>>`
        SELECT
          TO_CHAR((p."tanggal" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS bulan,
          COALESCE(SUM(p.nominal), 0) AS total
        FROM pengeluarans p
        WHERE p.status = 'VERIFIED'
          AND (${sqlGte}::timestamptz IS NULL OR (p."tanggal" AT TIME ZONE 'UTC') >= ${sqlGte})
          AND (p."tanggal" AT TIME ZONE 'UTC') < ${sqlLt}
        GROUP BY 1
        ORDER BY 1 ASC
      `,

      prisma.donasi.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: recentDonasiSelect,
      }),
    ])

    // Jendela "Semua waktu" dimulai dari bulan transaksi terlama agar tidak
    // ada data valid yang terpotong.
    let startMonth = startMonthFixed
    if (!startMonth) {
      const bulanTerdapatData = [...donasiPerBulan, ...pengeluaranPerBulan]
        .map((r) => r.bulan)
        .sort()
      startMonth =
        bulanTerdapatData[0] ?? addMonths(endMonth, -(DEFAULT_CHART_MONTHS - 1))
    }

    // Isi nol bulan tanpa transaksi agar grafik konsisten.
    const masukByMonth = new Map(donasiPerBulan.map((r) => [r.bulan, Number(r.total)]))
    const keluarByMonth = new Map(pengeluaranPerBulan.map((r) => [r.bulan, Number(r.total)]))
    const grafikBulanan = monthRange(startMonth, endMonth).map((bulan) => ({
      bulan,
      masuk: masukByMonth.get(bulan) ?? 0,
      keluar: keluarByMonth.get(bulan) ?? 0,
    }))

    const totalDonasi = Number(donasiPeriode._sum.nominal || 0)
    const totalPengeluaran = Number(pengeluaranPeriode._sum.nominal || 0)

    return NextResponse.json({
      success: true,
      data: {
        // Angka global — tidak terpengaruh filter periode.
        global: {
          totalKegiatan,
          kegiatanAktif,
          totalDonatur,
          totalPenerimaManfaat: Number(kegiatanManfaat._sum.jumlahPenerimaManfaat || 0),
          totalPanjangPipa: Number(kegiatanManfaat._sum.panjangPipa || 0),
        },
        // Angka periode — mengikuti filter dari/sampai, hanya VERIFIED.
        keuangan: {
          totalDonasi,
          totalPengeluaran,
          saldo: totalDonasi - totalPengeluaran,
          jumlahDonasi: donasiPeriode._count._all,
          jumlahPengeluaran: pengeluaranPeriode._count._all,
        },
        periode: {
          dari: dari || null,
          sampai: sampai || null,
        },
        grafikBulanan,
        kegiatanPerStatus: kegiatanPerStatusRaw.map((item) => ({
          status: item.status,
          count: item._count.id,
        })),
        recentKegiatan,
        recentDonasi: recentDonasi.map((item) => ({
          id: item.id,
          namaDonatur: item.namaDonatur || item.donatur?.nama || 'Donatur',
          kegiatan: item.kegiatan.namaKegiatan,
          tanggal: item.tanggal,
          nominal: Number(item.nominal),
          status: item.status,
        })),
      },
      message: 'Dashboard stats fetched successfully',
      error: null,
    })
  } catch (error) {
    // Detail hanya untuk log server, tidak pernah untuk client.
    console.error('[dashboard/stats] gagal:', error)
    return NextResponse.json(
      {
        success: false,
        data: null,
        message: 'Terjadi kesalahan pada server. Silakan coba lagi.',
        error: 'Internal server error',
      },
      { status: 500 }
    )
  }
}
