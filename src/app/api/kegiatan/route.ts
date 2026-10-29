import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { kegiatanCreateSchema, kegiatanListQuerySchema } from '@/lib/validations'
import { nextDateOnly, slugify, wibDayStart } from '@/lib/utils'

/**
 * Daftar kegiatan (dashboard, termasuk halaman arsip).
 *
 * Aturan (docs/blueprints/data-kegiatan.md):
 * - Wajib login (401 untuk tamu); halaman publik memakai /api/public/kegiatan.
 * - Tanpa filter `status`, kegiatan ARSIP dikecualikan (arsip punya halaman
 *   sendiri); `status=ARSIP` eksplisit tetap menampilkan arsip.
 * - `sortBy` dari whitelist (mencegah injection field ke orderBy) dan
 *   filter enum divalidasi; nilai tak valid diabaikan dengan fallback aman.
 * - Filter tanggal (`dariTanggal`/`sampaiTanggal`, YYYY-MM-DD) berlaku pada
 *   `createdAt` dengan batas hari WIB inklusif dua sisi.
 */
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
    const parsed = kegiatanListQuerySchema.safeParse(
      Object.fromEntries(searchParams.entries())
    )
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, data: null, message: 'Parameter tidak valid', error: 'Validation error' },
        { status: 400 }
      )
    }
    const {
      page, limit, search, status, jenisKegiatan, lokasi,
      dariTanggal, sampaiTanggal, sortBy, sortOrder,
    } = parsed.data
    const skip = (page - 1) * limit

    const where: Prisma.KegiatanWhereInput = {}

    if (search) {
      where.OR = [
        { namaKegiatan: { contains: search, mode: 'insensitive' } },
        { kodeKegiatan: { contains: search, mode: 'insensitive' } },
        { lokasi: { contains: search, mode: 'insensitive' } },
      ]
    }
    // Daftar aktif menyembunyikan ARSIP; filter status eksplisit menampilkan.
    where.status = status || { not: 'ARSIP' }
    if (jenisKegiatan) where.jenisKegiatan = jenisKegiatan
    if (lokasi) where.lokasi = { contains: lokasi, mode: 'insensitive' }
    if (dariTanggal || sampaiTanggal) {
      where.createdAt = {}
      if (dariTanggal) where.createdAt.gte = wibDayStart(dariTanggal)
      if (sampaiTanggal) where.createdAt.lt = wibDayStart(nextDateOnly(sampaiTanggal))
    }

    const [data, total] = await Promise.all([
      prisma.kegiatan.findMany({
        where,
        // Kolom yang dirender halaman daftar/arsip; tanpa data creator
        // (tidak dipakai UI dan berisi email).
        select: {
          id: true,
          kodeKegiatan: true,
          namaKegiatan: true,
          slug: true,
          jenisKegiatan: true,
          lokasi: true,
          status: true,
          targetDana: true,
          danaTerkumpul: true,
          totalPengeluaran: true,
          saldo: true,
          tanggalMulai: true,
          tanggalSelesai: true,
          createdAt: true,
        },
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
      }),
      prisma.kegiatan.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data,
      message: 'Kegiatan fetched successfully',
      error: null,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    // Detail hanya untuk log server, tidak pernah untuk client.
    console.error('[kegiatan:list] gagal:', error)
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

/** Penanda pelanggaran unique (slug/kode tabrakan karena create serentak). */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  )
}

/** Kode kegiatan baru: format dipertahankan `KG-<6 digit>`; keunikan dijamin retry. */
function buatKodeKegiatan(): string {
  return `KG-${Math.floor(100000 + Math.random() * 900000)}`
}

/** Suffix acak untuk unik-ulang slug bila tabrakan. */
function suffixUnik(): string {
  return Math.random().toString(36).slice(2, 8)
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json(
        { success: false, data: null, message: 'Unauthorized', error: 'Authentication required' },
        { status: 401 }
      )
    }

    const userId = session.user.id
    if (!userId) {
      return NextResponse.json(
        { success: false, data: null, message: 'User ID not found in session', error: 'Session error' },
        { status: 401 }
      )
    }

    // Pengelolaan kegiatan khusus SUPER_ADMIN/ADMIN (konsisten dengan gate
    // yang sudah ada; role lain hanya membaca).
    const role = (session.user as { role?: string | null }).role
    if (role !== 'SUPER_ADMIN' && role !== 'ADMIN') {
      return NextResponse.json(
        { success: false, data: null, message: 'Forbidden', error: 'Insufficient permissions' },
        { status: 403 }
      )
    }

    const body = await request.json().catch(() => null)
    const parsed = kegiatanCreateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          message: parsed.error.issues[0]?.message || 'Data tidak valid',
          error: 'Validation error',
        },
        { status: 400 }
      )
    }

    const data = parsed.data
    const baseSlug = slugify(data.namaKegiatan) || 'kegiatan'

    // Unique constraint database menjadi penjaga akhir: bila slug/kode
    // tabrakan karena dua create serentak (race), ulang dengan suffix acak —
    // tanpa pola check-then-create yang bocor saat bersaing.
    let kegiatan = null
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        kegiatan = await prisma.kegiatan.create({
          data: {
            kodeKegiatan: buatKodeKegiatan(),
            namaKegiatan: data.namaKegiatan,
            slug: attempt === 0 ? baseSlug : `${baseSlug}-${suffixUnik()}`,
            jenisKegiatan: data.jenisKegiatan,
            deskripsi: data.deskripsi,
            latarBelakang: data.latarBelakang,
            tujuan: data.tujuan,
            lokasi: data.lokasi,
            alamat: data.alamat,
            desa: data.desa,
            kecamatan: data.kecamatan,
            kabupaten: data.kabupaten,
            provinsi: data.provinsi,
            latitude: data.latitude,
            longitude: data.longitude,
            tanggalMulai: data.tanggalMulai ? new Date(data.tanggalMulai) : null,
            tanggalSelesai: data.tanggalSelesai ? new Date(data.tanggalSelesai) : null,
            targetDana: data.targetDana,
            jumlahPenerimaManfaat: data.jumlahPenerimaManfaat,
            jumlahMasjid: data.jumlahMasjid,
            jumlahKk: data.jumlahKk,
            panjangPipa: data.panjangPipa,
            sumberAir: data.sumberAir,
            status: data.status || 'DRAFT',
            // Identitas pengguna dari sesi yang tervalidasi — bukan payload.
            createdBy: userId,
          },
        })
        break
      } catch (createError) {
        if (!isUniqueViolation(createError) || attempt === 4) throw createError
      }
    }

    if (!kegiatan) {
      throw new Error('Kegiatan gagal dibuat setelah beberapa percobaan')
    }

    return NextResponse.json(
      { success: true, data: kegiatan, message: 'Kegiatan created successfully', error: null },
      { status: 201 }
    )
  } catch (error) {
    // Detail hanya untuk log server, tidak pernah untuk client.
    console.error('[kegiatan:create] gagal:', error)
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
